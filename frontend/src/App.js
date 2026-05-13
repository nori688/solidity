import React, { useEffect, useState } from 'react';
import './App.css';
import { ethers } from 'ethers';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3030';

function App() {
  const [account, setAccount] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [combinations, setCombinations] = useState([]);
  const [selectedA, setSelectedA] = useState('');
  const [selectedB, setSelectedB] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const connectWallet = async () => {
    if (!window.ethereum) return alert('Установите MetaMask!');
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
      const [invRes, itemsRes, combRes] = await Promise.all([
        fetch(`${API_BASE}/api/inventory/${account}`).then(r => r.json()),
        fetch(`${API_BASE}/api/items`).then(r => r.json()),
        fetch(`${API_BASE}/api/combinations`).then(r => r.json())
      ]);
      setInventory(invRes.data || []);
      setAvailableItems(itemsRes.data || []);
      setCombinations(combRes.data || []);
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [account]);

  const handleMint = async (itemId) => {
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      // Небольшая задержка, чтобы MetaMask синхронизировался
      await new Promise(resolve => setTimeout(resolve, 500));
      const tx = await signer.sendTransaction({
        to: account,
        value: ethers.parseEther('0.0001'),
      });
      await tx.wait();
      await fetch(`${API_BASE}/api/mint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: account, itemId }),
      });
      loadData();
      alert(`Предмет #${itemId} добавлен!`);
    } catch (err) {
      console.error(err);
      alert('Транзакция отменена или ошибка');
    }
    setLoading(false);
  };

  const handleCombine = async () => {
    if (!selectedA || !selectedB) return alert('Выберите два предмета');
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      await new Promise(resolve => setTimeout(resolve, 500));
      const tx = await signer.sendTransaction({
        to: account,
        value: ethers.parseEther('0.001'),
      });
      await tx.wait();

      const res = await fetch(`${API_BASE}/api/combine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: account,
          itemA: parseInt(selectedA),
          itemB: parseInt(selectedB),
        }),
      }).then(r => r.json());

      if (res.success) {
        setLastResult(res.data.resultName);
        loadData();
        setSelectedA('');
        setSelectedB('');
      } else {
        alert(res.error || 'Комбинация не найдена');
      }
    } catch (err) {
      console.error(err);
      alert('Транзакция отменена или ошибка');
    }
    setLoading(false);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Игра: Крафт предметов</h1>
        {!account ? (
          <button className="btn-primary" onClick={connectWallet}>Подключить кошелек</button>
        ) : (
          <span className="account-badge">Подключен: {account.slice(0,6)}...{account.slice(-4)}</span>
        )}
      </header>

      {account && (
        <main className="game-container">
          <section className="panel">
            <h2>Доступные айтемы</h2>
            <div className="items-grid">
              {availableItems.map((item) => (
                <div key={item.itemId} className="item-card">
                  <span className="item-name">{item.name}</span>
                  <span className="item-id">ID: #{item.itemId}</span>
                  <button 
                    className="btn-mint" 
                    onClick={() => handleMint(item.itemId)} 
                    disabled={loading}
                  >
                    {loading ? 'В процессе...' : 'Mint (0.0001 ETH)'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>Твой инвентарь</h2>
            {inventory.length === 0 ? (
              <p className="empty">Пока пусто. Создай свой первый предмет!</p>
            ) : (
              <ul className="inventory-list">
                {inventory.map((id, idx) => (
                  <li key={`${id}-${idx}`} className="inventory-item">Предмет #{id}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <h2>Скрестить предметы</h2>
            <div className="combine-form">
              <select value={selectedA} onChange={e => setSelectedA(e.target.value)}>
                <option value="">Первый предмет</option>
                {inventory.map((id, idx) => (
                  <option key={`a-${idx}`} value={id}>#{id}</option>
                ))}
              </select>
              <span className="plus">+</span>
              <select value={selectedB} onChange={e => setSelectedB(e.target.value)}>
                <option value="">Второй предмет</option>
                {inventory.map((id, idx) => (
                  <option key={`b-${idx}`} value={id}>#{id}</option>
                ))}
              </select>
              <button 
                className="btn-combine" 
                onClick={handleCombine} 
                disabled={loading || !selectedA || !selectedB}
              >
                {loading ? 'Смешивание...' : 'Скрестить (0.001 ETH)'}
              </button>
            </div>
            {lastResult && (
              <div className="result-message">
                <strong>Успех!</strong> Получено: {lastResult}
              </div>
            )}
          </section>

          <section className="panel">
            <h2>Известные рецепты</h2>
            <ul className="combinations-list">
              {combinations.map((c, idx) => (
                <li key={idx}>
                  {c.resultName} = #{c.itemA} + #{c.itemB}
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