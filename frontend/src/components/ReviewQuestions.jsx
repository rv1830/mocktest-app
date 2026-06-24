import React, { useState } from 'react';
import { Check, X, BookOpen, Clock, Tag } from 'lucide-react';

export default function ReviewQuestions({ details }) {
  const [filter, setFilter] = useState('all'); // 'all', 'correct', 'incorrect', 'unattempted'

  const filteredDetails = details.filter(d => {
    if (filter === 'all') return true;
    return d.status === filter;
  });

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  return (
    <div>
      {/* Filters bar */}
      <div className="tabs-container" style={{ borderBottom: 'none', marginBottom: '16px' }}>
        <button
          className={`tab-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({details.length})
        </button>
        <button
          className={`tab-btn ${filter === 'correct' ? 'active' : ''}`}
          onClick={() => setFilter('correct')}
          style={{ color: filter === 'correct' ? 'var(--color-success)' : '' }}
        >
          Correct ({details.filter(d => d.status === 'correct').length})
        </button>
        <button
          className={`tab-btn ${filter === 'incorrect' ? 'active' : ''}`}
          onClick={() => setFilter('incorrect')}
          style={{ color: filter === 'incorrect' ? 'var(--color-danger)' : '' }}
        >
          Incorrect ({details.filter(d => d.status === 'incorrect').length})
        </button>
        <button
          className={`tab-btn ${filter === 'unattempted' ? 'active' : ''}`}
          onClick={() => setFilter('unattempted')}
        >
          Unattempted ({details.filter(d => d.status === 'unattempted').length})
        </button>
      </div>

      {/* Questions list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {filteredDetails.map((q, index) => {
          let cardClass = 'glass-card review-q-card';
          let statusBadge = null;

          if (q.status === 'correct') {
            cardClass += ' correct';
            statusBadge = <span style={{ color: 'var(--color-success)', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}><Check size={16} /> Correct</span>;
          } else if (q.status === 'incorrect') {
            cardClass += ' incorrect';
            statusBadge = <span style={{ color: 'var(--color-danger)', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}><X size={16} /> Incorrect</span>;
          } else {
            cardClass += ' unattempted';
            statusBadge = <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.85rem' }}>Unattempted</span>;
          }

          return (
            <div key={q.number} className={cardClass}>
              {/* Question metadata row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 700 }}>Question {q.number}</span>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    <Clock size={14} />
                    <span>Time spent: {formatTime(q.timeSpent)}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    <Tag size={14} />
                    <span>{q.subject} • {q.topic}</span>
                  </div>
                  {statusBadge}
                </div>
              </div>

              {/* Question Text */}
              <p style={{ fontSize: '1.1rem', fontWeight: 500, lineHeight: '1.6', marginBottom: '20px', color: 'var(--text-primary)', whiteSpace: 'pre-line' }}>
                {q.text}
              </p>

              {/* Options list */}
              <div className="options-list" style={{ marginTop: '0', marginBottom: '24px' }}>
                {Object.entries(q.options).map(([key, value]) => {
                  const isUserAnswer = q.userAnswer === key;
                  const isCorrectAnswer = q.correctAnswer === key;

                  let optionStyle = {};
                  let letterStyle = {};

                  if (isCorrectAnswer) {
                    optionStyle = { borderColor: 'var(--color-success)', backgroundColor: 'rgba(16, 185, 129, 0.05)' };
                    letterStyle = { backgroundColor: 'var(--color-success)', color: 'white', borderColor: 'var(--color-success)' };
                  } else if (isUserAnswer && !isCorrectAnswer) {
                    optionStyle = { borderColor: 'var(--color-danger)', backgroundColor: 'rgba(239, 68, 68, 0.05)' };
                    letterStyle = { backgroundColor: 'var(--color-danger)', color: 'white', borderColor: 'var(--color-danger)' };
                  }

                  return (
                    <div key={key} className="option-card" style={{ ...optionStyle, cursor: 'default' }}>
                      <div className="option-letter" style={letterStyle}>{key}</div>
                      <div style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>{value}</div>
                      {isCorrectAnswer && <span style={{ marginLeft: 'auto', color: 'var(--color-success)', fontSize: '0.8rem', fontWeight: 600 }}>Correct Option</span>}
                      {isUserAnswer && !isCorrectAnswer && <span style={{ marginLeft: 'auto', color: 'var(--color-danger)', fontSize: '0.8rem', fontWeight: 600 }}>Your Answer</span>}
                    </div>
                  );
                })}
              </div>

              {/* Solution/Explanation Box */}
              <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--color-primary)' }}>
                  <BookOpen size={18} />
                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>Solution & Explanation:</span>
                </div>
                <p style={{ fontSize: '0.95rem', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
                  {q.explanation}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
