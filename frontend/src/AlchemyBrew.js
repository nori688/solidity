import React from 'react';
import './AlchemyBrew.css';

function AlchemyBrew({ phase, itemA, itemB, result, getEmoji, getName }) {
  if (!phase || phase === 'hidden') return null;

  const brewing = phase === 'brewing';
  const reveal = phase === 'reveal';

  return (
    <div className="alchemy-overlay" role="status" aria-live="polite">
      <div className={`alchemy-stage ${brewing ? 'is-brewing' : ''} ${reveal ? 'is-reveal' : ''}`}>
        <div className="alchemy-glow" aria-hidden="true" />

        {brewing && (
          <>
            <div className="alchemy-ingredients">
              <div className="alchemy-orb orb-left">
                <span className="orb-emoji">{getEmoji(itemA)}</span>
                <span className="orb-label">{getName(itemA)}</span>
              </div>
              <span className="alchemy-plus" aria-hidden="true">✦</span>
              <div className="alchemy-orb orb-right">
                <span className="orb-emoji">{getEmoji(itemB)}</span>
                <span className="orb-label">{getName(itemB)}</span>
              </div>
            </div>

            <div className="alchemy-cauldron" aria-hidden="true">
              <div className="cauldron-rim" />
              <div className="cauldron-liquid">
                <span className="bubble b1" />
                <span className="bubble b2" />
                <span className="bubble b3" />
                <span className="bubble b4" />
              </div>
              <div className="cauldron-swirl" />
            </div>
            <p className="alchemy-status">Смешиваем эссенции…</p>
          </>
        )}

        {reveal && result && (
          <div className="alchemy-result">
            <div className="result-burst" aria-hidden="true" />
            <div className="result-card">
              <span className="result-sparkle" aria-hidden="true">✨</span>
              <div className="result-icon">{getEmoji(result.id)}</div>
              <p className="result-title">Создано!</p>
              <p className="result-name">{result.name}</p>
            </div>
            <p className="alchemy-status">Предмет отправлен в инвентарь</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default AlchemyBrew;
