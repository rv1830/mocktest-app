import React, { useState, useEffect, useRef } from 'react';
import { Clock, CheckCircle2, Bookmark, HelpCircle, ChevronRight, ChevronLeft, LogOut, RefreshCw } from 'lucide-react';

export default function ExamPortal({ testId, onExamSubmitted }) {
  const [test, setTest] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // { qNum: optionKey }
  const [visited, setVisited] = useState(new Set()); // Set of qNums
  const [markedForReview, setMarkedForReview] = useState(new Set()); // Set of qNums
  const [timeSpent, setTimeSpent] = useState({}); // { qNum: seconds }
  const [timeLeft, setTimeLeft] = useState(0); // in seconds
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  const timerRef = useRef(null);
  const questionTimerRef = useRef(null);

  // Fetch test details
  useEffect(() => {
    const fetchTest = async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/tests/${testId}`);
        const data = await response.json();
        setTest(data);
        setTimeLeft(data.duration * 60);
        // Initialize time spent and mark question 1 as visited
        const initialTime = {};
        data.questions.forEach(q => {
          initialTime[q.number] = 0;
        });
        setTimeSpent(initialTime);
        setVisited(new Set([data.questions[0].number]));
      } catch (err) {
        console.error('Error fetching test:', err);
      }
    };
    fetchTest();
  }, [testId]);

  // Overall Countdown Timer and Active Question Timer
  useEffect(() => {
    if (!test || timeLeft <= 0) return;

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });

      // Increment time spent on the current active question
      if (test && test.questions[currentIdx]) {
        const currentQNum = test.questions[currentIdx].number;
        setTimeSpent(prev => ({
          ...prev,
          [currentQNum]: (prev[currentQNum] || 0) + 1
        }));
      }
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [test, currentIdx, timeLeft]);

  if (!test) {
    return (
      <div className="loading-overlay" style={{ position: 'relative', height: '60vh', background: 'transparent', backdropFilter: 'none' }}>
        <div className="spinner"></div>
        <h2>Loading Exam Portal...</h2>
      </div>
    );
  }

  if (!test.questions || test.questions.length === 0) {
    return (
      <div className="glass-card animate-fade-in" style={{ padding: '32px', maxWidth: '500px', margin: '40px auto', textAlign: 'center' }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700 }}>No Questions Found</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '12px', lineHeight: '1.6' }}>
          This test does not contain any questions. This usually happens if the PDF parsing failed or the AI model returned an empty list.
        </p>
        <button className="btn btn-primary" style={{ marginTop: '20px' }} onClick={() => window.location.reload()}>
          Go Back & Try Again
        </button>
      </div>
    );
  }

  const questions = test.questions;
  const currentQuestion = questions[currentIdx];
  const totalQuestions = questions.length;

  const handleSelectOption = (optionKey) => {
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.number]: optionKey
    }));
  };

  const handleClearResponse = () => {
    setAnswers(prev => {
      const updated = { ...prev };
      delete updated[currentQuestion.number];
      return updated;
    });
  };

  const handleMarkForReview = () => {
    setMarkedForReview(prev => {
      const updated = new Set(prev);
      if (updated.has(currentQuestion.number)) {
        updated.delete(currentQuestion.number);
      } else {
        updated.add(currentQuestion.number);
      }
      return updated;
    });
    handleNext();
  };

  const handleNext = () => {
    // Before navigating, mark as visited
    setVisited(prev => {
      const updated = new Set(prev);
      updated.add(currentQuestion.number);
      return updated;
    });

    if (currentIdx < totalQuestions - 1) {
      const nextQNum = questions[currentIdx + 1].number;
      setVisited(prev => {
        const updated = new Set(prev);
        updated.add(nextQNum);
        return updated;
      });
      setCurrentIdx(currentIdx + 1);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx(currentIdx - 1);
    }
  };

  const handleSelectQuestion = (index) => {
    const targetQNum = questions[index].number;
    setVisited(prev => {
      const updated = new Set(prev);
      updated.add(targetQNum);
      return updated;
    });
    setCurrentIdx(index);
  };

  const handleAutoSubmit = () => {
    console.log('Time is up! Auto submitting...');
    submitExam();
  };

  const submitExam = async () => {
    setIsSubmitting(true);
    try {
      const response = await fetch(`http://localhost:5000/api/tests/${testId}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          answers,
          timeSpent
        })
      });
      const data = await response.json();
      if (data.success) {
        onExamSubmitted(data.attemptId);
      }
    } catch (err) {
      console.error('Error submitting exam:', err);
      setIsSubmitting(false);
    }
  };

  // Helper formats
  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs > 0 ? hrs.toString().padStart(2, '0') + ':' : ''}${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Statistics for sidebar
  const answeredCount = Object.keys(answers).length;
  const markedCount = markedForReview.size;
  const unvisitedCount = totalQuestions - visited.size;
  const unansweredCount = totalQuestions - answeredCount - unvisitedCount;

  const isTimerCritical = timeLeft < 300; // Less than 5 mins
  const isTimerWarning = timeLeft >= 300 && timeLeft < 600; // 5 to 10 mins

  let timerClass = 'timer-container glass-card';
  if (isTimerCritical) timerClass += ' timer-danger';
  else if (isTimerWarning) timerClass += ' timer-warning';

  return (
    <div className="exam-layout-container animate-fade-in">
      {/* Sleek UPSC/TCS iON style local Header */}
      <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px', borderRadius: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#0f172a', color: 'white', padding: '4px 10px', borderRadius: '4px', fontWeight: 800, fontSize: '0.8rem', fontFamily: 'var(--font-display)', letterSpacing: '0.05em' }}>
            testFire
          </div>
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1.05rem', fontFamily: 'var(--font-display)' }}>
            {test.name}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Candidate: <strong style={{ color: 'var(--text-primary)' }}>UPSC Aspirant</strong></span>
          <span style={{ width: '1px', height: '14px', backgroundColor: 'var(--border-color)' }}></span>
          <span style={{ color: 'var(--text-secondary)' }}>Language: <strong style={{ color: 'var(--text-primary)' }}>English / Hinglish</strong></span>
        </div>
      </div>

      <div className="exam-grid-main">
        {/* Left Area: Questions */}
        <div className="question-area">
          <div className="glass-card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            
            {/* Question Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '20px' }}>
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                Question {currentIdx + 1} of {totalQuestions}
              </span>
              <div style={{ display: 'flex', gap: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <span className="glass-card" style={{ padding: '4px 10px', borderRadius: '15px' }}>
                  Subject: {currentQuestion.subject || 'General'}
                </span>
                <span className="glass-card" style={{ padding: '4px 10px', borderRadius: '15px' }}>
                  Time spent: {formatTime(timeSpent[currentQuestion.number] || 0)}
                </span>
              </div>
            </div>

            {/* Question Text */}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '1.15rem', fontWeight: 500, lineHeight: '1.6', color: 'var(--text-primary)', whiteSpace: 'pre-line' }}>
                {currentQuestion.text}
              </div>

              {/* Options */}
              <div className="options-list">
                {Object.entries(currentQuestion.options).map(([key, value]) => {
                  const isSelected = answers[currentQuestion.number] === key;
                  return (
                    <div
                      key={key}
                      className={`option-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSelectOption(key)}
                    >
                      <div className="option-letter">{key}</div>
                      <div style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>{value}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Question Footer Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '32px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn btn-secondary" onClick={handleClearResponse} disabled={!answers[currentQuestion.number]}>
                  <RefreshCw size={16} />
                  Clear Response
                </button>
                <button className={`btn ${markedForReview.has(currentQuestion.number) ? 'btn-primary' : 'btn-secondary'}`} onClick={handleMarkForReview}>
                  <Bookmark size={16} />
                  {markedForReview.has(currentQuestion.number) ? 'Marked for Review' : 'Mark for Review & Next'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn btn-secondary" onClick={handlePrev} disabled={currentIdx === 0}>
                  <ChevronLeft size={18} />
                  Previous
                </button>
                <button className="btn btn-primary" onClick={handleNext} disabled={currentIdx === totalQuestions - 1}>
                  Save & Next
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Right Area: Sidebar Grid & Controls */}
        <div className="sidebar-area">
          {/* Countdown Timer */}
          <div className={timerClass}>
            <Clock size={28} />
            <span>{formatTime(timeLeft)}</span>
          </div>

          {/* Candidate Stats */}
          <div className="glass-card" style={{ padding: '16px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Test Stats</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: 'var(--color-success)' }}></span>
                <span>Answered: <b>{answeredCount}</b></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: 'var(--color-danger)' }}></span>
                <span>Unanswered: <b>{unansweredCount}</b></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: 'var(--color-accent)' }}></span>
                <span>For Review: <b>{markedCount}</b></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: 'var(--text-muted)' }}></span>
                <span>Not Visited: <b>{unvisitedCount}</b></span>
              </div>
            </div>
          </div>

          {/* Question Grid Palette */}
          <div className="glass-card" style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '12px' }}>Question Palette</h3>
            
            <div className="palette-grid">
              {questions.map((q, idx) => {
                const qNum = q.number;
                const isCurrent = idx === currentIdx;
                const isAnswered = answers[qNum] !== undefined;
                const isMarked = markedForReview.has(qNum);
                const isVisited = visited.has(qNum);

                let btnClass = 'palette-btn';
                if (isMarked) btnClass += ' marked-review';
                else if (isAnswered) btnClass += ' answered';
                else if (isVisited) btnClass += ' not-answered';
                else btnClass += ' unvisited';

                if (isCurrent) btnClass += ' current';

                return (
                  <button
                    key={qNum}
                    className={btnClass}
                    onClick={() => handleSelectQuestion(idx)}
                  >
                    {qNum}
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '20px' }}>
              <button className="btn btn-danger" style={{ width: '100%', padding: '12px' }} onClick={() => setShowConfirmSubmit(true)}>
                <LogOut size={16} />
                Submit Exam
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Submit Confirmation Dialog */}
      {showConfirmSubmit && (
        <div className="loading-overlay">
          <div className="glass-card animate-fade-in" style={{ padding: '32px', maxWidth: '450px', textAlign: 'center' }}>
            <HelpCircle size={48} color="var(--color-warning)" style={{ marginBottom: '16px' }} />
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, marginBottom: '12px' }}>
              Confirm Test Submission
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: '24px', lineHeight: '1.5' }}>
              Are you sure you want to submit your exam? You will not be able to change your responses after submission.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', margin: '16px 0', padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', fontSize: '0.9rem' }}>
              <div>Total Questions: <b>{totalQuestions}</b></div>
              <div>Answered: <b style={{ color: 'var(--color-success)' }}>{answeredCount}</b></div>
              <div>Marked for Review: <b style={{ color: 'var(--color-accent)' }}>{markedCount}</b></div>
              <div>Unattempted: <b style={{ color: 'var(--color-danger)' }}>{unansweredCount + unvisitedCount}</b></div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
              <button className="btn btn-secondary" onClick={() => setShowConfirmSubmit(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => { setShowConfirmSubmit(false); submitExam(); }}>
                Yes, Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submission Loading Overlay */}
      {isSubmitting && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 600 }}>Evaluating Responses...</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.0rem', fontStyle: 'italic' }}>
            Running scoring scripts and consulting Llama-3 AI for performance feedback...
          </p>
        </div>
      )}
    </div>
  );
}
