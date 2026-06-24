import React, { useEffect, useState } from 'react';
import { Award, CheckCircle, XCircle, AlertCircle, Clock, BarChart3, HelpCircle, BrainCircuit, RefreshCw, Eye } from 'lucide-react';
import ReviewQuestions from './ReviewQuestions';

export default function ResultDashboard({ attemptId, onReset }) {
  const [results, setResults] = useState(null);
  const [activeTab, setActiveTab] = useState('insights'); // 'insights' or 'review'
  const [hoveredPoint, setHoveredPoint] = useState(null);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const response = await fetch(`http://localhost:5000/api/results/${attemptId}`);
        const data = await response.json();
        setResults(data);
      } catch (err) {
        console.error('Error fetching results:', err);
      }
    };
    fetchResults();
  }, [attemptId]);

  if (!results) {
    return (
      <div className="loading-overlay" style={{ position: 'relative', height: '60vh', background: 'transparent', backdropFilter: 'none' }}>
        <div className="spinner"></div>
        <h2>Loading Performance Report...</h2>
      </div>
    );
  }

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs > 0 ? hrs + 'h ' : ''}${mins}m ${secs}s`;
  };

  // Simple Markdown-to-HTML parser to display Groq AI Feedback beautifully
  const renderMarkdown = (text) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      let isBullet = false;
      let cleanLine = line;

      if (line.startsWith('- ') || line.startsWith('* ')) {
        isBullet = true;
        cleanLine = line.substring(2);
      }

      // Headers
      if (cleanLine.startsWith('### ')) {
        const content = cleanLine.replace('### ', '');
        return <h4 key={idx} style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '14px', marginBottom: '6px', fontFamily: 'var(--font-display)' }}>{content}</h4>;
      }
      if (cleanLine.startsWith('## ')) {
        const content = cleanLine.replace('## ', '');
        return <h3 key={idx} style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '18px', marginBottom: '8px', fontFamily: 'var(--font-display)', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>{content}</h3>;
      }
      if (cleanLine.startsWith('# ')) {
        const content = cleanLine.replace('# ', '');
        return <h2 key={idx} style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '22px', marginBottom: '10px', fontFamily: 'var(--font-display)' }}>{content}</h2>;
      }

      // Match bold tags **...**
      const boldRegex = /\*\*(.*?)\*\*/g;
      const parts = [];
      let lastIndex = 0;
      let match;
      while ((match = boldRegex.exec(cleanLine)) !== null) {
        if (match.index > lastIndex) {
          parts.push(cleanLine.substring(lastIndex, match.index));
        }
        parts.push(<strong key={match.index} style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{match[1]}</strong>);
        lastIndex = boldRegex.lastIndex;
      }
      if (lastIndex < cleanLine.length) {
        parts.push(cleanLine.substring(lastIndex));
      }

      const contentToRender = parts.length > 0 ? parts : cleanLine;

      if (isBullet) {
        return (
          <li key={idx} style={{ marginLeft: '16px', marginBottom: '6px', listStyleType: 'disc', color: 'var(--text-secondary)', lineHeight: '1.5', fontSize: '0.95rem' }}>
            {contentToRender}
          </li>
        );
      }

      if (cleanLine.trim() === '') {
        return <div key={idx} style={{ height: '8px' }}></div>;
      }

      return <p key={idx} style={{ marginBottom: '8px', lineHeight: '1.5', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{contentToRender}</p>;
    });
  };

  // Calculate SVG Scatter Plot Metrics
  const chartWidth = 700;
  const chartHeight = 250;
  const padding = { top: 20, right: 30, bottom: 40, left: 50 };

  const dataPoints = results.details.map(d => ({
    number: d.number,
    time: d.timeSpent,
    status: d.status,
    topic: d.topic,
    subject: d.subject
  }));

  const maxTime = Math.max(...dataPoints.map(p => p.time), 10); // avoid div by zero, min 10s
  const roundedMaxTime = Math.ceil(maxTime / 30) * 30; // Round up to nearest 30 seconds

  return (
    <div className="animate-fade-in">
      {/* Title Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#0f172a', color: 'white', padding: '3px 8px', borderRadius: '4px', fontWeight: 800, fontSize: '0.75rem', fontFamily: 'var(--font-display)', marginBottom: '8px', letterSpacing: '0.05em' }}>
            testFire
          </div>
          <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 600 }}>Mock Evaluation Report</div>
          <h1 className="text-gradient" style={{ fontFamily: 'var(--font-display)', fontSize: '2.2rem', fontWeight: 800, marginTop: '4px' }}>
            {results.testName}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn btn-secondary" onClick={onReset}>
            <RefreshCw size={16} />
            Evaluate New Test
          </button>
        </div>
      </div>

      {/* Main Scorecard Grid */}
      <div className="results-grid">
        <div className="glass-card stat-card" style={{ borderLeft: '4px solid var(--color-primary)' }}>
          <Award size={32} color="var(--color-primary)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px' }}>Net Marks</span>
          <div className="stat-value text-gradient">{results.score} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ {results.maxScore}</span></div>
        </div>

        <div className="glass-card stat-card" style={{ borderLeft: '4px solid var(--color-success)' }}>
          <CheckCircle size={32} color="var(--color-success)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px' }}>Correct Answers</span>
          <div className="stat-value" style={{ color: 'var(--color-success)' }}>{results.correctCount}</div>
        </div>

        <div className="glass-card stat-card" style={{ borderLeft: '4px solid var(--color-danger)' }}>
          <XCircle size={32} color="var(--color-danger)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px' }}>Incorrect Answers</span>
          <div className="stat-value" style={{ color: 'var(--color-danger)' }}>{results.incorrectCount}</div>
        </div>

        <div className="glass-card stat-card" style={{ borderLeft: '4px solid var(--text-muted)' }}>
          <HelpCircle size={32} color="var(--text-muted)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px' }}>Unattempted</span>
          <div className="stat-value" style={{ color: 'var(--text-secondary)' }}>{results.unattemptedCount}</div>
        </div>

        <div className="glass-card stat-card" style={{ borderLeft: '4px solid var(--color-accent)' }}>
          <Clock size={32} color="var(--color-accent)" />
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '12px' }}>Time Taken</span>
          <div className="stat-value" style={{ fontSize: '1.8rem', color: 'var(--text-primary)', marginTop: '14px' }}>
            {formatTime(results.totalTimeSeconds)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs-container">
        <button
          className={`tab-btn ${activeTab === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveTab('insights')}
        >
          <BrainCircuit size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
          AI Diagnosis & Insights
        </button>
        <button
          className={`tab-btn ${activeTab === 'review' ? 'active' : ''}`}
          onClick={() => setActiveTab('review')}
        >
          <Eye size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
          Detailed Question Review
        </button>
      </div>

      {activeTab === 'insights' && (
        <div>
          {/* Charts and Bars Layout */}
          <div className="analysis-layout">
            
            {/* Left: Subject Wise Breakdown */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                <BarChart3 size={20} color="var(--color-primary)" />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 600 }}>Subject-wise Performance</h3>
              </div>

              {Object.entries(results.subjectPerformance).map(([subject, data]) => {
                const subAccuracy = data.correct + data.incorrect > 0
                  ? Math.round((data.correct / (data.correct + data.incorrect)) * 100)
                  : 0;

                // Color schemes based on accuracy
                let barColor = 'var(--color-danger)';
                if (subAccuracy >= 70) barColor = 'var(--color-success)';
                else if (subAccuracy >= 45) barColor = 'var(--color-warning)';

                return (
                  <div key={subject} className="progress-container">
                    <div className="progress-header">
                      <span>{subject}</span>
                      <span>
                        {data.correct}/{data.correct + data.incorrect} correct ({subAccuracy}%)
                      </span>
                    </div>
                    <div className="progress-bar-bg">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${subAccuracy}%`,
                          backgroundColor: barColor
                        }}
                      ></div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      <span>Spent: {formatTime(data.timeSpent)}</span>
                      <span>Avg time: {Math.round(data.timeSpent / data.total)}s / q</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Time Analysis Scatter Plot */}
            <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                <Clock size={20} color="var(--color-accent)" />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 600 }}>Time Spent Per Question</h3>
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative' }}>
                {/* SVG Chart */}
                <div style={{ overflowX: 'auto', padding: '10px' }}>
                  <svg width={chartWidth} height={chartHeight} style={{ overflow: 'visible' }}>
                    {/* Gridlines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                      const yVal = padding.top + ratio * (chartHeight - padding.top - padding.bottom);
                      const displayTime = Math.round(roundedMaxTime * (1 - ratio));
                      return (
                        <g key={i}>
                          <line
                            x1={padding.left}
                            y1={yVal}
                            x2={chartWidth - padding.right}
                            y2={yVal}
                            stroke="var(--border-color)"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={padding.left - 10}
                            y={yVal + 4}
                            fill="var(--text-muted)"
                            fontSize="10"
                            textAnchor="end"
                          >
                            {displayTime}s
                          </text>
                        </g>
                      );
                    })}

                    {/* Y Axis line */}
                    <line
                      x1={padding.left}
                      y1={padding.top}
                      x2={padding.left}
                      y2={chartHeight - padding.bottom}
                      stroke="var(--border-color)"
                      strokeWidth="2"
                    />

                    {/* X Axis line */}
                    <line
                      x1={padding.left}
                      y1={chartHeight - padding.bottom}
                      x2={chartWidth - padding.right}
                      y2={chartHeight - padding.bottom}
                      stroke="var(--border-color)"
                      strokeWidth="2"
                    />

                    {/* X Axis Labels */}
                    <text
                      x={(chartWidth - padding.left - padding.right) / 2 + padding.left}
                      y={chartHeight - 10}
                      fill="var(--text-muted)"
                      fontSize="12"
                      textAnchor="middle"
                    >
                      Question Number
                    </text>

                    {/* Plot Points */}
                    {dataPoints.map((p, idx) => {
                      // Map point to X/Y coordinates
                      const xRange = chartWidth - padding.left - padding.right;
                      const yRange = chartHeight - padding.top - padding.bottom;

                      const x = padding.left + ((p.number - 1) / (dataPoints.length - 1)) * xRange;
                      // y increases downwards, so subtract from chartHeight
                      const y = chartHeight - padding.bottom - (p.time / roundedMaxTime) * yRange;

                      let dotColor = 'var(--text-muted)';
                      if (p.status === 'correct') dotColor = 'var(--color-success)';
                      else if (p.status === 'incorrect') dotColor = 'var(--color-danger)';

                      return (
                        <circle
                          key={idx}
                          cx={x}
                          cy={y}
                          r={hoveredPoint && hoveredPoint.number === p.number ? 8 : 4}
                          fill={dotColor}
                          opacity={hoveredPoint && hoveredPoint.number === p.number ? 1 : 0.75}
                          style={{ transition: 'r 0.15s, opacity 0.15s', cursor: 'pointer' }}
                          onMouseEnter={() => setHoveredPoint(p)}
                          onMouseLeave={() => setHoveredPoint(null)}
                        />
                      );
                    })}
                  </svg>
                </div>

                {/* Tooltip detail */}
                <div style={{ height: '50px', marginTop: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {hoveredPoint ? (
                    <div className="glass-card animate-fade-in" style={{ padding: '8px 16px', fontSize: '0.85rem', display: 'flex', gap: '16px', borderLeft: `3px solid ${hoveredPoint.status === 'correct' ? 'var(--color-success)' : hoveredPoint.status === 'incorrect' ? 'var(--color-danger)' : 'var(--text-muted)'}` }}>
                      <span>Q. No: <b>{hoveredPoint.number}</b></span>
                      <span>Topic: <b>{hoveredPoint.topic}</b></span>
                      <span>Time: <b>{hoveredPoint.time} seconds</b></span>
                      <span>Status: <b style={{ textTransform: 'capitalize', color: hoveredPoint.status === 'correct' ? 'var(--color-success)' : hoveredPoint.status === 'incorrect' ? 'var(--color-danger)' : 'inherit' }}>{hoveredPoint.status}</b></span>
                    </div>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Hover over the scatter dots to view question stats</span>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* AI Mentorship insights card */}
          <div className="glass-card" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
              <BrainCircuit size={28} color="var(--color-primary)" />
              <div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700 }}>AI Strategic Assessment</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Custom performance analysis generated by Groq Llama-3 AI</p>
              </div>
            </div>
            <div style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
              {renderMarkdown(results.aiFeedback)}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'review' && (
        <ReviewQuestions details={results.details} />
      )}
    </div>
  );
}
