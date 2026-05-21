import React, { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { ethers } from 'ethers';
import AlchemyBrew from './AlchemyBrew';
import {
  unlockAudio,
  playClick,
  playMint,
  playBrew,
  playSuccess,
  playError,
} from './sounds';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3030';

const FALLBACK_EMOJI = ['⚔️', '🛡️', '🧪', '💎', '🔮', '📜', '🗝️', '🏺'];

async function parseApiResponse(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text?.slice(0, 200) || `Ошибка сервера (${response.status})`);
  }
}

async function sendEthPayment(signer, to, ethAmount) {
  const tx = await signer.sendTransaction({
    to,
    value: ethers.parseEther(ethAmount),
  });
  return tx.wait();
}

function App() {
  const [account, setAccount] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [shopItems, setShopItems] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [combinations, setCombinations] = useState([]);
  const [selectedA, setSelectedA] = useState('');
  const [selectedB, setSelectedB] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [alchemy, setAlchemy] = useState(null);
  const [highlightIdx, setHighlightIdx] = useState(null);
  const alchemyTimers = useRef([]);

  const getItemEmoji = useCallback(
    (id) => {
      const numId = Number(id);
      const item = catalog.find((i) => i.itemId === numId);
      if (item?.imageUrl) return item.imageUrl;
      return FALLBACK_EMOJI[numId % FALLBACK_EMOJI.length];
    },
    [catalog]
  );

  const getItemName = useCallback(
    (id) => {
      const numId = Number(id);
      const item = catalog.find((i) => i.itemId === numId);
      if (item?.name) return item.name;
      const combo = combinations.find((c) => c.result === numId);
      if (combo?.resultName) return combo.resultName;
      return 'Неизвестный предмет';
    },
    [catalog, combinations]
  );

  const connectWallet = async () => {
    if (!window.ethereum) return alert('Установите MetaMask!');
    playClick();
    unlockAudio();
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();
      console.log('Chain ID:', Number(network.chainId));
      const accounts = await provider.send('eth_requestAccounts', []);
      setAccount(accounts[0]);
    } catch (err) {
      console.error(err);
    }
  };

  const loadData = async () => {
    if (!account) return;
    try {
      const [invRes, shopRes, catalogRes, combRes] = await Promise.all([
        fetch(`${API_BASE}/api/inventory/${account}`).then((r) => r.json()),
        fetch(`${API_BASE}/api/items`).then((r) => r.json()),
        fetch(`${API_BASE}/api/catalog`).then((r) => r.json()),
        fetch(`${API_BASE}/api/combinations`).then((r) => r.json()),
      ]);
      setInventory(invRes.data || []);
      setShopItems(shopRes.data || []);
      setCatalog(catalogRes.data || []);
      setCombinations(combRes.data || []);
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [account]);

  useEffect(() => {
    return () => alchemyTimers.current.forEach(clearTimeout);
  }, []);

  const clearAlchemyTimers = () => {
    alchemyTimers.current.forEach(clearTimeout);
    alchemyTimers.current = [];
  };

  const scheduleAlchemy = (fn, ms) => {
    const id = setTimeout(fn, ms);
    alchemyTimers.current.push(id);
    return id;
  };

  const highlightResultInInventory = (items, resultId) => {
    let lastIdx = -1;
    items.forEach((id, i) => {
      if (id === resultId) lastIdx = i;
    });
    setHighlightIdx(lastIdx >= 0 ? lastIdx : null);
    scheduleAlchemy(() => setHighlightIdx(null), 4500);
  };

  const finishAlchemy = useCallback((resultName) => {
    setAlchemy(null);
    setLastResult(resultName);
    playSuccess();
  }, []);

  useEffect(() => {
    if (highlightIdx === null) return;
    document.getElementById('inventory-panel')?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [highlightIdx]);

  const handleMint = async (itemId) => {
    playClick();
    unlockAudio();
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      await provider.getBlockNumber();
      await new Promise((resolve) => setTimeout(resolve, 300));
      await sendEthPayment(signer, account, '0.0001');

      const mintRes = await parseApiResponse(
        await fetch(`${API_BASE}/api/mint`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address: account, itemId }),
        })
      );

      if (mintRes.success && mintRes.data?.itemIds) {
        setInventory(mintRes.data.itemIds);
      } else {
        loadData();
      }
      playMint();
      alert(`${getItemName(itemId)} добавлен в инвентарь!`);
    } catch (err) {
      console.error(err);
      playError();
      const msg = String(err?.message || err);
      if (msg.includes('getTransactionCount') || msg.includes('invalid BigNumber')) {
        alert(
          'MetaMask не синхронизирован с Ganache.\n' +
            'Сбросьте аккаунт: MetaMask → Сеть ItemCombo → ⋮ → Сбросить данные аккаунта.\n' +
            'Затем: docker-compose restart ganache'
        );
      } else {
        alert(msg.includes('купить') ? msg : 'Транзакция отменена или ошибка');
      }
    }
    setLoading(false);
  };

  const handleCombine = async () => {
    if (selectedA === '' || selectedB === '') return alert('Выберите два предмета');
    if (selectedA === selectedB) return alert('Выберите два разных слота в инвентаре');

    playClick();
    unlockAudio();

    const slotA = parseInt(selectedA, 10);
    const slotB = parseInt(selectedB, 10);
    const itemA = inventory[slotA];
    const itemB = inventory[slotB];

    if (itemA === undefined || itemB === undefined) {
      return alert('Предметы не найдены в инвентаре');
    }

    setLoading(true);
    clearAlchemyTimers();

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      await provider.getBlockNumber();
      await new Promise((resolve) => setTimeout(resolve, 300));
      await sendEthPayment(signer, account, '0.001');

      const res = await parseApiResponse(
        await fetch(`${API_BASE}/api/combine`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address: account, itemA, itemB }),
        })
      );

      if (res.success) {
        const { resultId, resultName, itemIds } = res.data;

        if (Array.isArray(itemIds)) {
          setInventory(itemIds);
          highlightResultInInventory(itemIds, resultId);
        } else {
          await loadData();
        }

        setSelectedA('');
        setSelectedB('');
        setLoading(false);

        playBrew();
        setAlchemy({
          phase: 'brewing',
          itemA,
          itemB,
          result: { id: resultId, name: resultName },
        });

        scheduleAlchemy(() => {
          setAlchemy((prev) => (prev ? { ...prev, phase: 'reveal' } : null));
        }, 2200);

        scheduleAlchemy(() => {
          finishAlchemy(resultName);
        }, 4000);
      } else {
        playError();
        alert(res.error || 'Комбинация не найдена');
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      playError();
      const msg = String(err?.message || err);
      if (msg.includes('getTransactionCount') || msg.includes('invalid BigNumber')) {
        alert(
          'MetaMask не синхронизирован с Ganache.\n' +
            'Сбросьте аккаунт в MetaMask и перезапустите Ganache.'
        );
      } else if (msg.includes('Kind:') || msg.includes('Недостаточно')) {
        alert(msg);
      } else {
        alert('Транзакция отменена или ошибка');
      }
      setLoading(false);
    }
  };

  return (
    <div className="App">
      {alchemy && (
        <AlchemyBrew
          phase={alchemy.phase}
          itemA={alchemy.itemA}
          itemB={alchemy.itemB}
          result={alchemy.result}
          getEmoji={getItemEmoji}
          getName={getItemName}
        />
      )}

      {loading && !alchemy && (
        <div className="loading-overlay" aria-hidden="true">
          <div className="loading-spinner" />
        </div>
      )}

      <header className="App-header">
        <h1>Игра: Крафт предметов</h1>
        <p className="subtitle">Собирай, минти и комбинируй предметы через MetaMask</p>
        <div className="header-actions">
          {!account ? (
            <button className="btn-primary" onClick={connectWallet}>
              Подключить кошелёк
            </button>
          ) : (
            <span className="account-badge">
              {account.slice(0, 6)}...{account.slice(-4)}
            </span>
          )}
        </div>
      </header>

      {!account ? (
        <div className="connect-prompt">
          <p>Подключите MetaMask, чтобы начать игру</p>
          <p className="hint">Нужен установленный кошелёк и тестовая сеть</p>
        </div>
      ) : (
        <main className="game-container">
          <section className="panel panel-wide">
            <h2>
              <span className="panel-icon" aria-hidden="true">🛒</span>
              Магазин
            </h2>
            <p className="panel-hint">Только базовые элементы. Крафтовые — через комбинации.</p>
            <div className="items-grid">
              {shopItems.map((item) => (
                <div key={item.itemId} className="item-card">
                  <div className="item-icon" aria-hidden="true">
                    {item.imageUrl || getItemEmoji(item.itemId)}
                  </div>
                  <span className="item-name">{item.name}</span>
                  <button
                    className="btn-mint"
                    onClick={() => handleMint(item.itemId)}
                    disabled={loading}
                  >
                    {loading ? 'В процессе...' : 'Mint · 0.0001 ETH'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="panel" id="inventory-panel">
            <h2>
              <span className="panel-icon" aria-hidden="true">📦</span>
              Твой инвентарь
            </h2>
            {inventory.length === 0 ? (
              <p className="empty">Пока пусто. Купи элементы в магазине!</p>
            ) : (
              <ul className="inventory-list">
                {inventory.map((id, idx) => (
                  <li
                    key={`${id}-${idx}`}
                    className={`inventory-item${highlightIdx === idx ? ' inventory-item--new' : ''}`}
                  >
                    <span className="inv-emoji">{getItemEmoji(id)}</span>
                    {getItemName(id)}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className={`panel combine-panel${
              selectedA !== '' && selectedB !== '' ? ' combine-panel--ready' : ''
            }`}
          >
            <h2>
              <span className="panel-icon" aria-hidden="true">⚗️</span>
              Скрестить предметы
            </h2>
            {selectedA !== '' && selectedB !== '' && !alchemy && (
              <div className="combine-preview" aria-hidden="true">
                <span className="preview-orb">{getItemEmoji(inventory[parseInt(selectedA, 10)])}</span>
                <span className="preview-plus">⚗</span>
                <span className="preview-orb">{getItemEmoji(inventory[parseInt(selectedB, 10)])}</span>
              </div>
            )}
            <div className="combine-form">
              <select
                value={selectedA}
                onChange={(e) => {
                  playClick();
                  setSelectedA(e.target.value);
                }}
              >
                <option value="">Первый предмет</option>
                {inventory.map((id, idx) => (
                  <option key={`a-${idx}`} value={String(idx)}>
                    {getItemEmoji(id)} {getItemName(id)}
                  </option>
                ))}
              </select>
              <span className="plus" aria-hidden="true">+</span>
              <select
                value={selectedB}
                onChange={(e) => {
                  playClick();
                  setSelectedB(e.target.value);
                }}
              >
                <option value="">Второй предмет</option>
                {inventory.map((id, idx) => (
                  <option key={`b-${idx}`} value={String(idx)}>
                    {getItemEmoji(id)} {getItemName(id)}
                  </option>
                ))}
              </select>
              <button
                className="btn-combine"
                onClick={handleCombine}
                disabled={loading || !!alchemy || selectedA === '' || selectedB === ''}
              >
                {loading || alchemy ? 'Смешивание...' : 'Скрестить · 0.001 ETH'}
              </button>
            </div>
            {lastResult && (
              <div className="result-message">
                <strong>Успех!</strong> Получено: {lastResult}
              </div>
            )}
          </section>

          <section className="panel panel-wide">
            <h2>
              <span className="panel-icon" aria-hidden="true">📖</span>
              Известные рецепты
            </h2>
            <ul className="combinations-list">
              {combinations.map((c, idx) => (
                <li key={idx}>
                  <span className="recipe-result">
                    {getItemEmoji(c.result)} {c.resultName}
                  </span>
                  <span className="recipe-eq">=</span>
                  <span className="recipe-parts">
                    {getItemEmoji(c.itemA)} {getItemName(c.itemA)} + {getItemEmoji(c.itemB)}{' '}
                    {getItemName(c.itemB)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}
    </div>
  );
}

export default App;
