import React, { useState, useEffect } from 'react';
import { UploadCloud, FileText, Settings, Award, AlertCircle, Sparkles, CheckCircle2, Info } from 'lucide-react';

export default function UploadScreen({ onUploadSuccess }) {
  const [testName, setTestName] = useState('Mock Test');
  const [duration, setDuration] = useState(120);
  const [correctMarks, setCorrectMarks] = useState(2.0);
  const [incorrectMarks, setIncorrectMarks] = useState(-0.66);
  const [questionsFile, setQuestionsFile] = useState(null);
  const [solutionsFile, setSolutionsFile] = useState(null);
  
  // Job processing states
  const [isLoading, setIsLoading] = useState(false);
  const [jobProgress, setJobProgress] = useState(0);
  const [jobStep, setJobStep] = useState('');
  const [questionsCount, setQuestionsCount] = useState(0);
  const [solutionsCount, setSolutionsCount] = useState(0);
  const [jobErrors, setJobErrors] = useState([]);
  
  const [error, setError] = useState('');

  const handleFileChange = (e, type) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
      if (type === 'questions') {
        setQuestionsFile(file);
      } else {
        setSolutionsFile(file);
      }
      setError('');
    } else {
      setError('Please upload a valid PDF file.');
    }
  };

  const pollJobStatus = (jobId) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/jobs/${jobId}`);
        if (!response.ok) throw new Error('Failed to fetch job status.');
        
        const data = await response.json();
        
        setJobProgress(data.progress || 0);
        setJobStep(data.currentStep || 'Processing...');
        setQuestionsCount(data.questionsParsedCount || 0);
        setSolutionsCount(data.solutionsParsedCount || 0);
        setJobErrors(data.errors || []);

        if (data.status === 'completed') {
          clearInterval(interval);
          setIsLoading(false);
          if (data.testId) {
            onUploadSuccess(data.testId);
          } else {
            setError('Test generated but test ID was missing.');
          }
        } else if (data.status === 'failed') {
          clearInterval(interval);
          setIsLoading(false);
          setError(data.currentStep || 'Processing failed.');
        }
      } catch (err) {
        clearInterval(interval);
        setIsLoading(false);
        setError('Connection lost while evaluating PDF. Please check backend server.');
      }
    }, 1500);

    return interval;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionsFile) {
      setError('Questions PDF is required.');
      return;
    }

    setIsLoading(true);
    setJobProgress(0);
    setJobStep('Uploading files to server...');
    setQuestionsCount(0);
    setSolutionsCount(0);
    setJobErrors([]);
    setError('');

    try {
      const formData = new FormData();
      formData.append('questionsPdf', questionsFile);
      if (solutionsFile) {
        formData.append('solutionsPdf', solutionsFile);
      }
      formData.append('testName', testName);
      formData.append('duration', duration);
      formData.append('correctMarks', correctMarks);
      formData.append('incorrectMarks', incorrectMarks);

      const response = await fetch('http://localhost:5000/api/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to start upload processing');
      }

      const data = await response.json();
      if (data.success && data.jobId) {
        pollJobStatus(data.jobId);
      } else {
        throw new Error('Invalid response from server.');
      }
    } catch (err) {
      setError(err.message || 'An error occurred while uploading. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '36px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '16px', background: 'rgba(255, 255, 255, 0.7)', padding: '6px 14px', borderRadius: '30px', border: '1px solid rgba(226, 232, 240, 0.9)', backdropFilter: 'blur(8px)' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444', boxShadow: '0 0 8px #ef4444' }}></span>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '0.85rem', color: '#0f172a', letterSpacing: '0.05em', textTransform: 'uppercase' }}>testFire</span>
        </div>
        <h1 className="text-gradient" style={{ fontFamily: 'var(--font-display)', fontSize: '2.8rem', fontWeight: 800, marginBottom: '12px', letterSpacing: '-0.02em' }}>
          Real-Time Test Simulator
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem', lineHeight: '1.6' }}>
          Upload your mock questions PDF and optional answer key. We will generate an interactive, timed mock exam with deep performance analytics.
        </p>
      </div>

      {error && (
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', borderColor: 'var(--color-danger)', backgroundColor: 'rgba(239, 68, 68, 0.05)', color: 'var(--color-danger)', marginBottom: '24px', borderRadius: '8px' }}>
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="upload-grid">
          {/* Questions Upload */}
          <div className={`glass-card upload-card ${questionsFile ? 'active' : ''}`} style={{ position: 'relative' }}>
            <input
              type="file"
              accept=".pdf"
              id="questions-pdf-input"
              onChange={(e) => handleFileChange(e, 'questions')}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
            />
            <UploadCloud size={48} color={questionsFile ? 'var(--color-success)' : 'var(--color-primary)'} style={{ marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>Questions PDF</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px' }}>
              Drag & drop or click to browse
            </p>
            {questionsFile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-success)', fontSize: '0.9rem', fontWeight: 500 }}>
                <FileText size={16} />
                <span>{questionsFile.name.length > 25 ? questionsFile.name.substring(0, 22) + '...' : questionsFile.name}</span>
              </div>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>* Required</span>
            )}
          </div>

          {/* Solutions Upload */}
          <div className={`glass-card upload-card ${solutionsFile ? 'active' : ''}`} style={{ position: 'relative' }}>
            <input
              type="file"
              accept=".pdf"
              id="solutions-pdf-input"
              onChange={(e) => handleFileChange(e, 'solutions')}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
            />
            <UploadCloud size={48} color={solutionsFile ? 'var(--color-success)' : 'var(--color-accent)'} style={{ marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>Solutions/Answer Key PDF</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px' }}>
              Drag & drop or click to browse
            </p>
            {solutionsFile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-success)', fontSize: '0.9rem', fontWeight: 500 }}>
                <FileText size={16} />
                <span>{solutionsFile.name.length > 25 ? solutionsFile.name.substring(0, 22) + '...' : solutionsFile.name}</span>
              </div>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Optional (Required for immediate evaluation)</span>
            )}
          </div>
        </div>

        {/* Configuration settings */}
        <div className="glass-card config-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
            <Settings size={20} color="var(--color-primary)" />
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 600 }}>Test Parameters Configuration</h3>
          </div>

          <div className="form-group">
            <label htmlFor="test-name">Test / Exam Name</label>
            <input
              type="text"
              id="test-name"
              className="form-control"
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="e.g. UPSC Prelims Mock 1 / BPSC 69th GS Paper"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
            <div className="form-group">
              <label htmlFor="test-duration">Duration (Minutes)</label>
              <input
                type="number"
                id="test-duration"
                className="form-control"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 120)}
                min="1"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="correct-marks">Marks Per Correct Answer</label>
              <input
                type="number"
                step="0.01"
                id="correct-marks"
                className="form-control"
                value={correctMarks}
                onChange={(e) => setCorrectMarks(parseFloat(e.target.value) || 2.0)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="incorrect-marks">Negative Marks Per Wrong Answer</label>
              <input
                type="number"
                step="0.01"
                id="incorrect-marks"
                className="form-control"
                value={incorrectMarks}
                onChange={(e) => setIncorrectMarks(parseFloat(e.target.value) || 0)}
                required
              />
            </div>
          </div>
        </div>

        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary" style={{ padding: '12px 28px', fontSize: '1.05rem' }}>
            <Sparkles size={18} />
            Generate Real-Time Mock Test
          </button>
        </div>
      </form>

      {/* Queue Processing Overlay */}
      {isLoading && (
        <div className="loading-overlay">
          <div className="glass-card animate-fade-in" style={{ padding: '32px', width: '90%', maxWidth: '550px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700 }} className="text-gradient">
                Queue processing active...
              </h2>
              <span className="glass-card" style={{ padding: '4px 12px', fontSize: '0.8rem', borderRadius: '15px', color: 'var(--color-primary)', borderColor: 'var(--color-primary)' }}>
                {jobProgress}%
              </span>
            </div>

            {/* Custom Progress Bar */}
            <div className="progress-bar-bg" style={{ height: '14px', borderRadius: '7px' }}>
              <div
                className="progress-bar-fill"
                style={{
                  width: `${jobProgress}%`,
                  background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)',
                  borderRadius: '7px'
                }}
              ></div>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '0.95rem' }}>
              <Info size={18} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>Current step:</span>
                <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>{jobStep}</span>
              </div>
            </div>

            {/* Real-time counters */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Questions extracted:</span>
                <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>{questionsCount}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Solutions mapped:</span>
                <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{solutionsCount}</span>
              </div>
            </div>

            {/* Warnings list if any */}
            {jobErrors.length > 0 && (
              <div style={{ maxHeight: '120px', overflowY: 'auto', border: '1px solid rgba(245, 158, 11, 0.3)', backgroundColor: 'rgba(245, 158, 11, 0.05)', borderRadius: '8px', padding: '12px' }}>
                <span style={{ color: 'var(--color-warning)', fontWeight: 600, fontSize: '0.8rem', display: 'block', marginBottom: '6px' }}>
                  Processing Warnings / Retries:
                </span>
                <ul style={{ paddingLeft: '14px', margin: 0 }}>
                  {jobErrors.map((err, i) => (
                    <li key={i} style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '4px' }}>
                      {err}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center', lineHeight: '1.4' }}>
              To ensure 100% accuracy, we process files page-by-page and delay requests to prevent API rate-limiting. Please keep this tab open.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
