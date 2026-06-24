import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths for local JSON storage
const DATA_DIR = path.join(__dirname, '..', 'data');
const TESTS_DIR = path.join(DATA_DIR, 'tests');
const ATTEMPTS_DIR = path.join(DATA_DIR, 'attempts');

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(TESTS_DIR)) fs.mkdirSync(TESTS_DIR);
if (!fs.existsSync(ATTEMPTS_DIR)) fs.mkdirSync(ATTEMPTS_DIR);

// In-Memory Job Store for Queued Tasks
const jobs = new Map();

// Helper to delay execution (prevents rate-limiting)
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function to call Groq API with automatic retry
async function callGroqWithRetry(prompt, jsonMode = true, retries = 3) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not defined in the environment variables.');
  }

  const model = 'llama-3.3-70b-versatile';
  console.log(`[Groq API] Initializing call to model: ${model}. JSON Mode: ${jsonMode}`);

  const requestBody = {
    model: model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.1
  };

  if (jsonMode) {
    requestBody.response_format = { type: 'json_object' };
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`[Groq API] Sending request. Attempt ${attempt}/${retries}...`);
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      console.log(`[Groq API] Response received. HTTP Status: ${response.status}`);

      if (response.status === 429) {
        const waitTime = attempt * 5000;
        console.warn(`[Groq API] [WARNING] Rate Limit (429) hit. Waiting ${waitTime}ms before retry...`);
        await delay(waitTime);
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Groq API Error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content;
      console.log(`[Groq API] Call succeeded. Content Length: ${content.length} chars.`);
      return jsonMode ? JSON.parse(content) : content;
    } catch (err) {
      console.error(`[Groq API] [ERROR] Attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      const waitTime = attempt * 2000;
      console.log(`[Groq API] Waiting ${waitTime}ms before retrying...`);
      await delay(waitTime);
    }
  }
}

// Extract PDF text page-by-page
async function extractPdfPageTexts(pdfBuffer, typeName = "PDF") {
  console.log(`[PDF Parser] Starting extraction for ${typeName}...`);
  const pageTexts = [];
  const options = {
    pagerender: function(pageData) {
      const pageIndex = pageTexts.length + 1;
      console.log(`[PDF Parser] [Page ${pageIndex}] pagerender callback fired.`);
      return pageData.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false })
        .then(function(textContent) {
          try {
            let lastY, text = '';
            if (textContent && Array.isArray(textContent.items)) {
              for (let item of textContent.items) {
                const y = (item && item.transform && item.transform.length >= 6) ? item.transform[5] : null;
                if (y === null || lastY === y || !lastY) {
                  text += (item.str || '') + ' ';
                } else {
                  text += '\n' + (item.str || '');
                }
                lastY = y;
              }
            }
            const cleanedText = text.replace(/[ ]+/g, ' ').trim();
            pageTexts.push(cleanedText);
            console.log(`[PDF Parser] [Page ${pageIndex}] Parsed successfully. Chars: ${cleanedText.length}. Preview: "${cleanedText.substring(0, 80).replace(/\n/g, ' ')}..."`);
            return cleanedText;
          } catch (err) {
            console.error(`[PDF Parser] [Page ${pageIndex}] [ERROR] Text loop failure:`, err.message);
            return "";
          }
        })
        .catch(err => {
          console.error(`[PDF Parser] [Page ${pageIndex}] [ERROR] getTextContent failed:`, err.message);
          return "";
        });
    }
  };
  
  try {
    const result = await pdf(pdfBuffer, options);
    console.log(`[PDF Parser] finished. Total pages in array: ${pageTexts.length}, numpages property: ${result.numpages}`);
    return pageTexts;
  } catch (err) {
    console.error(`[PDF Parser] [FATAL ERROR] pdf-parse execution failed:`, err.message);
    throw err;
  }
}

// Group page texts into chunks of 3 pages
function chunkPageTexts(pageTexts, typeName = "PDF") {
  const chunks = [];
  const pagesPerChunk = 3;
  
  for (let i = 0; i < pageTexts.length; i += pagesPerChunk) {
    const group = pageTexts.slice(i, i + pagesPerChunk);
    const chunkText = group.join('\n\n--- PAGE BREAK ---\n\n');
    chunks.push({
      text: chunkText,
      startPage: i + 1,
      endPage: Math.min(i + pagesPerChunk, pageTexts.length)
    });
  }
  
  console.log(`[Chunker] grouped ${pageTexts.length} pages of ${typeName} into ${chunks.length} chunks.`);
  return chunks;
}

// Background Job Worker
async function processPdfJob(jobId, questionsBuffer, solutionsBuffer, testName, duration, correctMarks, incorrectMarks) {
  const job = jobs.get(jobId);
  if (!job) return;

  console.log(`\n=================== STARTING BACKGROUND JOB: ${jobId} ===================`);
  console.log(`[Job Worker] Test: "${testName}", Duration: ${duration}m, Correct: ${correctMarks}, Incorrect: ${incorrectMarks}`);

  try {
    // Step 1: Extract Questions PDF text
    job.currentStep = "Extracting text from Questions PDF...";
    job.progress = 5;
    jobs.set(jobId, { ...job });

    const qPageTexts = await extractPdfPageTexts(questionsBuffer, "Questions PDF");
    const fullText = qPageTexts.join('\n\n--- PAGE BREAK ---\n\n');
    
    // Save raw text to disk for debugging
    fs.writeFileSync(path.join(DATA_DIR, 'raw_questions_text.txt'), fullText, 'utf8');
    console.log(`[Job Worker] Saved raw questions text to: backend/data/raw_questions_text.txt (Total size: ${fullText.length} chars)`);

    // Step 1.2: Extract Solutions PDF text if present
    let sChunks = [];
    if (solutionsBuffer) {
      job.currentStep = "Extracting text from Solutions PDF...";
      jobs.set(jobId, { ...job });
      
      const sPageTexts = await extractPdfPageTexts(solutionsBuffer, "Solutions PDF");
      const fullSolutionsRawText = sPageTexts.join('\n\n--- PAGE BREAK ---\n\n');
      fs.writeFileSync(path.join(DATA_DIR, 'raw_solutions_text.txt'), fullSolutionsRawText, 'utf8');
      console.log(`[Job Worker] Saved raw solutions text to: backend/data/raw_solutions_text.txt (Total size: ${fullSolutionsRawText.length} chars)`);

      sChunks = chunkPageTexts(sPageTexts, "Solutions PDF");
      job.totalSolutionChunks = sChunks.length;
    }

    job.progress = 10;
    jobs.set(jobId, { ...job });

    const parsedQuestionsList = [];
    const parsedSolutionsList = [];

    // Decide execution path based on document length
    // If text size is small (< 40000 chars), process in ONE single Groq call to prevent duplicate questions and preserve logical flow
    if (fullText.length < 40000) {
      console.log(`[Job Worker] Document text is small (${fullText.length} chars). Sending entire file in a single Groq API call...`);
      job.currentStep = "Analyzing document content using Groq Llama-3.3...";
      jobs.set(jobId, { ...job });

      const prompt = `
You are a professional exam paper compiler. Your task is to generate or extract multiple-choice questions (MCQs) from the text below and format them as a structured JSON object.
The output MUST be a JSON object with a single key "questions" containing an array of question objects.

Each question object in the "questions" array must contain:
- "number": The question number (integer, starting from 1 sequentially).
- "text": The complete question text.
  * If the text already contains MCQs, extract them verbatim (clean up headers/footers/page numbers).
  * If the text contains study notes, tables of facts, or lists (e.g. lists of military exercises, countries, purposes), you must GENERATE high-quality, unique MCQs for each distinct fact/row (e.g. "Which of the following exercises is conducted between India and USA?").
- "options": An object containing the options (e.g. {"A": "Option text 1", "B": "Option text 2", "C": "Option text 3", "D": "Option text 4"}).
  * If the text already has options, extract them verbatim.
  * If you are generating questions from facts, you must create 4 options (A, B, C, D) where one is correct and the other 3 are plausible, high-quality distractors.
- "correctOption": The correct option character (e.g. "A", "B", "C", "D"). Must be uppercase. Identifies which option is the correct answer.
- "explanation": A detailed explanation of why the correct option is the correct answer based on the facts in the text.
- "subject": The general subject category (e.g. "History", "Polity", "Geography", "Economy", "Science & Technology", "Environment", "Current Affairs", "General Aptitude").
- "topic": The specific topic/chapter (e.g. "Military Exercises", "Fundamental Rights", "Mauryan Empire").

Strict Guidelines:
1. Create unique questions. Do NOT repeat similar questions (e.g., do not ask "Which exercise is between India and USA" multiple times; instead, ask about different exercises or ask about the purpose/location to vary the questions).
2. Generate or extract questions for ALL facts, table rows, or questions present in the text. Try to capture as many unique items as possible.
3. Maintain bilingual languages if present in the text.
4. Output ONLY the JSON object. Do not wrap in markdown code block tags.

Text content:
${fullText}
      `;

      try {
        const result = await callGroqWithRetry(prompt, true);
        console.log(`[Job Worker] Single-call result parsed successfully.`);
        if (result && result.questions && Array.isArray(result.questions)) {
          console.log(`[Job Worker] Total questions parsed in single call: ${result.questions.length}`);
          parsedQuestionsList.push(...result.questions);
          job.questionsParsedCount = parsedQuestionsList.length;
        } else {
          console.warn(`[Job Worker] [WARNING] "questions" key missing or not an array in single-call API response!`);
          console.log(`[Job Worker] Raw JSON returned:`, JSON.stringify(result));
        }
      } catch (err) {
        console.error(`[Job Worker] [ERROR] Single-call parsing failed:`, err.message);
        job.errors.push(`Document parsing error: ${err.message}`);
      }

      job.progress = 50;
      jobs.set(jobId, { ...job });

    } else {
      // Large Document: process page-by-page chunks
      const qChunks = chunkPageTexts(qPageTexts, "Questions PDF");
      job.totalQuestionChunks = qChunks.length;
      jobs.set(jobId, { ...job });

      for (let i = 0; i < qChunks.length; i++) {
        const chunk = qChunks[i];
        job.currentStep = `Parsing questions from pages ${chunk.startPage} to ${chunk.endPage}...`;
        jobs.set(jobId, { ...job });

        console.log(`\n--- [Questions Chunk ${i + 1}/${qChunks.length}] (Pages ${chunk.startPage} - ${chunk.endPage}) ---`);
        console.log(`[Job Worker] Size: ${chunk.text.length} characters. Prefix: "${chunk.text.substring(0, 120).replace(/\n/g, ' ')}..."`);

        const prompt = `
You are a professional exam paper compiler. Your task is to generate or extract multiple-choice questions (MCQs) from the text below and format them as a structured JSON object.
The output MUST be a JSON object with a single key "questions" containing an array of question objects.

Each question object in the "questions" array must contain:
- "number": The question number (integer). If the text has explicit questions, use their numbers. If you are generating questions from tables or lists of facts, assign sequential numbers (continuing from previous numbers).
- "text": The complete question text.
  * If the text already contains MCQs, extract them verbatim (clean up headers/footers/page numbers).
  * If the text contains study notes, tables of facts, or lists (e.g. lists of military exercises, countries, purposes), you must GENERATE a high-quality MCQ for each fact/row (e.g. "Which of the following exercises is conducted between India and USA?").
- "options": An object containing the options (e.g. {"A": "Option text 1", "B": "Option text 2", "C": "Option text 3", "D": "Option text 4"}).
  * If the text already has options, extract them verbatim.
  * If you are generating questions from facts, you must create 4 options (A, B, C, D) where one is correct and the other 3 are plausible, high-quality distractors.
- "correctOption": The correct option character (e.g. "A", "B", "C", "D"). Must be uppercase. Identifies which option is the correct answer.
- "explanation": A detailed explanation of why the correct option is the correct answer based on the facts in the text.
- "subject": The general subject category.
- "topic": The specific topic/chapter.

Strict Guidelines:
1. Generate or extract questions for ALL facts, table rows, or questions present in the text. Do not skip any.
2. Maintain bilingual languages if present in the text.
3. Clean up formatting noise (page breaks, page numbers, running headers).
4. Output ONLY the JSON object. Do not wrap in markdown code block tags.

Text content:
${chunk.text}
        `;

        try {
          const result = await callGroqWithRetry(prompt, true);
          console.log(`[Job Worker] [Questions Chunk ${i + 1}] API Result parsed successfully.`);
          if (result && result.questions && Array.isArray(result.questions)) {
            console.log(`[Job Worker] [Questions Chunk ${i + 1}] Questions parsed: ${result.questions.length}`);
            parsedQuestionsList.push(...result.questions);
            job.questionsParsedCount = parsedQuestionsList.length;
          } else {
            console.warn(`[Job Worker] [Questions Chunk ${i + 1}] [WARNING] "questions" key missing or not an array!`);
          }
        } catch (err) {
          console.error(`[Job Worker] [Questions Chunk ${i + 1}] [ERROR] Parsing failed:`, err.message);
          job.errors.push(`Questions pages ${chunk.startPage}-${chunk.endPage}: ${err.message}`);
        }

        job.progress = Math.round(10 + ((i + 1) / qChunks.length) * 40);
        jobs.set(jobId, { ...job });
        
        await delay(1500);
      }
    }

    // Step 3: Parse Solutions sequentially if a separate solution PDF was uploaded
    if (solutionsBuffer && sChunks.length > 0) {
      for (let i = 0; i < sChunks.length; i++) {
        const chunk = sChunks[i];
        job.currentStep = `Parsing solutions from pages ${chunk.startPage} to ${chunk.endPage}...`;
        jobs.set(jobId, { ...job });

        console.log(`\n--- [Solutions Chunk ${i + 1}/${sChunks.length}] (Pages ${chunk.startPage} - ${chunk.endPage}) ---`);
        console.log(`[Job Worker] Size: ${chunk.text.length} characters. Prefix: "${chunk.text.substring(0, 120).replace(/\n/g, ' ')}..."`);

        const prompt = `
You are an expert exam parser. Analyze the following text extracted from pages ${chunk.startPage} to ${chunk.endPage} of a PDF containing solutions and answer keys.
Extract all answers/solutions present in this text and convert them into a structured JSON object.
The output MUST be a JSON object with a single key "solutions" which is an array of objects.

Each solution object in the "solutions" array must contain:
- "number": The question number (integer).
- "correctOption": The correct option character (e.g., "A", "B", "C", "D", "E"). Must be uppercase. Extract this exactly from the answer key.
- "explanation": The detailed explanation if present in the text. Copy it verbatim. If not present, write a brief, objective explanation based on the facts in the text.
- "subject": The general subject category (e.g., "History", "Polity", "Geography", "Economy", "Science & Technology", "Environment", "Current Affairs", "General Aptitude").
- "topic": The specific topic/chapter (e.g., "Fundamental Rights", "Mauryan Empire", "Monetary Policy").

Strict Rules:
1. Copy options and explanations verbatim. Do NOT make up answers or summarize key info.
2. Output ONLY the JSON object. Do not include markdown code block styling or any additional text.

Text content:
${chunk.text}
        `;

        try {
          const result = await callGroqWithRetry(prompt, true);
          console.log(`[Job Worker] [Solutions Chunk ${i + 1}] API Result parsed successfully.`);

          if (result && result.solutions && Array.isArray(result.solutions)) {
            console.log(`[Job Worker] [Solutions Chunk ${i + 1}] Solutions parsed: ${result.solutions.length}`);
            parsedSolutionsList.push(...result.solutions);
            job.solutionsParsedCount = parsedSolutionsList.length;
          } else {
            console.warn(`[Job Worker] [Solutions Chunk ${i + 1}] [WARNING] "solutions" key missing!`);
          }
        } catch (err) {
          console.error(`[Job Worker] [Solutions Chunk ${i + 1}] [ERROR] Parsing failed:`, err.message);
          job.errors.push(`Solutions pages ${chunk.startPage}-${chunk.endPage}: ${err.message}`);
        }

        job.progress = Math.round(50 + ((i + 1) / sChunks.length) * 40);
        jobs.set(jobId, { ...job });

        await delay(1500);
      }
    }

    // Step 4: Merge and complete
    job.currentStep = "Merging questions and answer keys...";
    job.progress = 95;
    jobs.set(jobId, { ...job });

    console.log(`\n[Job Worker] Finalizing. Raw Questions Parsed: ${parsedQuestionsList.length}, Raw Solutions Parsed: ${parsedSolutionsList.length}`);

    // Deduplicate and re-index questions to ensure sequential numbering (1 to N) and clean up duplicates
    const uniqueQuestions = [];
    const seenTexts = new Set();
    let currentNum = 1;

    // Sort by original number first
    parsedQuestionsList.sort((a, b) => a.number - b.number);

    parsedQuestionsList.forEach(q => {
      if (!q.text || q.text.trim().length < 8) return;

      const normalizedText = q.text.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!seenTexts.has(normalizedText)) {
        seenTexts.add(normalizedText);

        // Normalize options keys to uppercase
        const cleanOptions = {};
        if (q.options) {
          Object.entries(q.options).forEach(([k, v]) => {
            cleanOptions[k.toUpperCase().trim()] = v;
          });
        }

        // Find solution key if a separate solution PDF was parsed
        const sol = parsedSolutionsList.find(s => s.number === q.number);
        
        let correctOption = q.correctOption ? q.correctOption.toUpperCase().trim() : null;
        let explanation = q.explanation || 'No explanation provided.';
        let subject = q.subject || 'General';
        let topic = q.topic || 'General';

        if (sol) {
          if (sol.correctOption) correctOption = sol.correctOption.toUpperCase().trim();
          if (sol.explanation && sol.explanation !== 'No explanation provided.') explanation = sol.explanation;
          if (sol.subject && sol.subject !== 'General') subject = sol.subject;
          if (sol.topic && sol.topic !== 'General') topic = sol.topic;
        }

        uniqueQuestions.push({
          number: currentNum++, // assign clean sequential number
          text: q.text.trim(),
          options: cleanOptions,
          correctOption,
          explanation,
          subject,
          topic
        });
      } else {
        console.log(`[Job Worker] [DEDUPLICATOR] Removed duplicate question: "${q.text.substring(0, 60)}..."`);
      }
    });

    console.log(`[Job Worker] Deduplicator complete. Kept ${uniqueQuestions.length} unique questions out of ${parsedQuestionsList.length}.`);

    const testId = 'test_' + Date.now();
    const testData = {
      id: testId,
      name: testName,
      duration,
      correctMarks,
      incorrectMarks,
      createdAt: new Date().toISOString(),
      questions: uniqueQuestions
    };

    fs.writeFileSync(path.join(TESTS_DIR, `${testId}.json`), JSON.stringify(testData, null, 2));

    job.status = 'completed';
    job.progress = 100;
    job.currentStep = `Completed successfully! Parsed ${uniqueQuestions.length} questions.`;
    job.testId = testId;
    jobs.set(jobId, { ...job });

    console.log(`[Job Worker] Job ${jobId} finished successfully. Saved test ${testId} with ${uniqueQuestions.length} questions.`);
    console.log(`=================== JOB COMPLETED ===================\n`);

  } catch (err) {
    console.error(`[Job Worker] [FATAL JOB ERROR] Job ${jobId} failed:`, err);
    job.status = 'failed';
    job.currentStep = `Failed: ${err.message}`;
    jobs.set(jobId, { ...job });
  }
}

// Fastify Route Plugin
export default async function apiRoutes(fastify, options) {
  
  // Route to initiate PDF upload (Queues the task in background)
  fastify.post('/upload', async (req, reply) => {
    try {
      const parts = req.parts();
      let questionsBuffer = null;
      let solutionsBuffer = null;
      let fields = {};

      for await (const part of parts) {
        if (part.file) {
          const buffer = await part.toBuffer();
          if (part.fieldname === 'questionsPdf') {
            questionsBuffer = buffer;
          } else if (part.fieldname === 'solutionsPdf') {
            solutionsBuffer = buffer;
          }
        } else {
          fields[part.fieldname] = part.value;
        }
      }

      if (!questionsBuffer) {
        return reply.status(400).send({ error: 'Questions PDF is required.' });
      }

      const testName = fields.testName || 'Mock Test';
      const duration = parseInt(fields.duration) || 120;
      const correctMarks = parseFloat(fields.correctMarks) || 2.0;
      const incorrectMarks = parseFloat(fields.incorrectMarks) || -0.66;

      const jobId = 'job_' + Date.now();
      const newJob = {
        id: jobId,
        status: 'processing',
        progress: 0,
        currentStep: 'Queueing PDFs for processing...',
        totalQuestionChunks: 0,
        totalSolutionChunks: 0,
        questionsParsedCount: 0,
        solutionsParsedCount: 0,
        errors: [],
        testId: null
      };

      jobs.set(jobId, newJob);
      console.log(`[API POST /upload] Job ${jobId} queued. Extracted Question PDF buffer size: ${questionsBuffer.length} bytes.`);

      // Start processing in the background
      processPdfJob(jobId, questionsBuffer, solutionsBuffer, testName, duration, correctMarks, incorrectMarks);

      return reply.send({
        success: true,
        jobId,
        message: 'PDF upload processing started in queue.'
      });

    } catch (err) {
      console.error('[API POST /upload] [ERROR] Upload failed:', err);
      return reply.status(500).send({ error: 'Failed to upload PDFs: ' + err.message });
    }
  });

  // Check queue status
  fastify.get('/jobs/:id', async (req, reply) => {
    const { id } = req.params;
    const job = jobs.get(id);
    if (!job) {
      return reply.status(404).send({ error: 'Job not found.' });
    }
    return reply.send(job);
  });

  // Route to fetch active test questions (Hiding correct answers)
  fastify.get('/tests/:id', async (req, reply) => {
    try {
      const { id } = req.params;
      const testPath = path.join(TESTS_DIR, `${id}.json`);
      if (!fs.existsSync(testPath)) {
        return reply.status(404).send({ error: 'Test not found' });
      }

      const testData = JSON.parse(fs.readFileSync(testPath, 'utf8'));
      
      const secureQuestions = testData.questions.map(q => {
        const { correctOption, explanation, ...rest } = q;
        return rest;
      });

      return reply.send({
        id: testData.id,
        name: testData.name,
        duration: testData.duration,
        correctMarks: testData.correctMarks,
        incorrectMarks: testData.incorrectMarks,
        questions: secureQuestions
      });
    } catch (err) {
      return reply.status(500).send({ error: err.message });
    }
  });

  // Route to submit a test attempt
  fastify.post('/tests/:id/submit', async (req, reply) => {
    try {
      const { id } = req.params;
      const { answers, timeSpent } = req.body;
      
      const testPath = path.join(TESTS_DIR, `${id}.json`);
      if (!fs.existsSync(testPath)) {
        return reply.status(404).send({ error: 'Test not found' });
      }

      const testData = JSON.parse(fs.readFileSync(testPath, 'utf8'));
      const questions = testData.questions;

      let correctCount = 0;
      let incorrectCount = 0;
      let unattemptedCount = 0;
      const details = [];
      const subjectPerformance = {};

      questions.forEach(q => {
        const userAns = answers[q.number] || null;
        const correctAns = q.correctOption || null;
        const seconds = timeSpent[q.number] || 0;

        let status = 'unattempted';
        if (userAns) {
          if (correctAns && userAns.toUpperCase().trim() === correctAns.toUpperCase().trim()) {
            status = 'correct';
            correctCount++;
          } else {
            status = 'incorrect';
            incorrectCount++;
          }
        } else {
          unattemptedCount++;
        }

        const subject = q.subject || 'General';
        if (!subjectPerformance[subject]) {
          subjectPerformance[subject] = { total: 0, correct: 0, incorrect: 0, timeSpent: 0 };
        }
        subjectPerformance[subject].total++;
        subjectPerformance[subject].timeSpent += seconds;
        if (status === 'correct') subjectPerformance[subject].correct++;
        if (status === 'incorrect') subjectPerformance[subject].incorrect++;

        details.push({
          number: q.number,
          text: q.text,
          options: q.options,
          userAnswer: userAns,
          correctAnswer: correctAns,
          explanation: q.explanation,
          subject,
          topic: q.topic || 'General',
          status,
          timeSpent: seconds
        });
      });

      const score = (correctCount * testData.correctMarks) + (incorrectCount * testData.incorrectMarks);
      const maxScore = questions.length * testData.correctMarks;
      const accuracy = correctCount + incorrectCount > 0 
        ? Math.round((correctCount / (correctCount + incorrectCount)) * 100) 
        : 0;
      
      const totalTimeSeconds = Object.values(timeSpent).reduce((a, b) => a + b, 0);

      const questionsDetails = details.map(d => ({
        number: d.number,
        text: d.text,
        options: d.options,
        userAnswer: d.userAnswer,
        correctAnswer: d.correctAnswer,
        explanation: d.explanation,
        status: d.status
      }));

      console.log(`Generating AI Performance Analysis from Groq... Total questions: ${questionsDetails.length}`);
      const aiPrompt = `
You are an AI Education Mentor for UPSC/BPSC aspirants. Analyze the following student performance data and provide a detailed review of the questions.

Performance summary:
- Total Questions: ${questions.length}
- Attempted: ${correctCount + incorrectCount}
- Correct: ${correctCount}
- Incorrect: ${incorrectCount}
- Net Marks: ${score.toFixed(2)} / ${maxScore.toFixed(2)}
- Accuracy: ${accuracy}%

Questions Details (with questions, options, user's answers, correct answers, status, and explanations):
${JSON.stringify(questionsDetails.slice(0, 30), null, 2)}

Provide a personalized review in markdown format containing:
1. **Quick Strategy Review**: A 2-3 sentence feedback on their speed, accuracy, and overall strategy.
2. **Review of Questions**: For each question in the list, write a concise explanation in Hinglish (Hindi + English mix) explaining:
   - "Question X: [Brief topic/question title] - [Status: Correct/Incorrect/Unattempted]"
   - "Your Answer: [User's selected option or 'Not Attempted']"
   - "Correct Answer: [Correct option]"
   - "Why? [Explain in clear Hinglish why the correct option is right and the key concept they need to remember]"
3. **Key Takeaway**: A motivational sentence for their next attempt.

Do NOT generate generic study calendars or day-by-day plans. Focus entirely on explaining the correct concepts for all the questions listed.
`;

      let aiFeedback = 'Unable to generate AI analysis at this moment.';
      try {
        aiFeedback = await callGroqWithRetry(aiPrompt, false);
      } catch (err) {
        console.error('Error generating AI analysis:', err.message);
      }

      const attemptId = 'attempt_' + Date.now();
      const attemptData = {
        attemptId,
        testId: id,
        testName: testData.name,
        score: parseFloat(score.toFixed(2)),
        maxScore,
        correctCount,
        incorrectCount,
        unattemptedCount,
        accuracy,
        totalTimeSeconds,
        subjectPerformance,
        aiFeedback,
        details,
        submittedAt: new Date().toISOString()
      };

      fs.writeFileSync(path.join(ATTEMPTS_DIR, `${attemptId}.json`), JSON.stringify(attemptData, null, 2));
      console.log(`Saved attempt ${attemptId}.`);

      return reply.send({
        success: true,
        attemptId
      });

    } catch (err) {
      console.error('Error submitting test:', err);
      return reply.status(500).send({ error: err.message });
    }
  });

  // Route to get attempt results
  fastify.get('/results/:attemptId', async (req, reply) => {
    try {
      const { attemptId } = req.params;
      const attemptPath = path.join(ATTEMPTS_DIR, `${attemptId}.json`);
      if (!fs.existsSync(attemptPath)) {
        return reply.status(404).send({ error: 'Attempt not found' });
      }

      const attemptData = JSON.parse(fs.readFileSync(attemptPath, 'utf8'));
      return reply.send(attemptData);
    } catch (err) {
      return reply.status(500).send({ error: err.message });
    }
  });
}
