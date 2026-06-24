import React, { useState } from 'react';
import UploadScreen from './components/UploadScreen';
import ExamPortal from './components/ExamPortal';
import ResultDashboard from './components/ResultDashboard';

export default function App() {
  const [view, setView] = useState('upload'); // 'upload', 'exam', 'results'
  const [activeTestId, setActiveTestId] = useState(null);
  const [activeAttemptId, setActiveAttemptId] = useState(null);

  const handleUploadSuccess = (testId) => {
    setActiveTestId(testId);
    setView('exam');
  };

  const handleExamSubmitted = (attemptId) => {
    setActiveAttemptId(attemptId);
    setView('results');
  };

  const handleReset = () => {
    setActiveTestId(null);
    setActiveAttemptId(null);
    setView('upload');
  };

  return (
    <div className={`app-container ${view === 'exam' ? 'fullscreen-test-mode' : ''}`}>
      <main className="main-content">
        {view === 'upload' && (
          <UploadScreen onUploadSuccess={handleUploadSuccess} />
        )}
        {view === 'exam' && (
          <ExamPortal testId={activeTestId} onExamSubmitted={handleExamSubmitted} />
        )}
        {view === 'results' && (
          <ResultDashboard attemptId={activeAttemptId} onReset={handleReset} />
        )}
      </main>
    </div>
  );
}
