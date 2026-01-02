import React from 'react';

const rings = [
  { id: 'ring_default', name: 'Classic Gold', path: '/models/ring.glb', color: '#FFD700' },
  { id: 'ring_silver', name: 'Modern Silver', path: '/models/ring2.glb', color: '#C0C0C0' },
  // Add more rings here
];

const RingSelector = ({ onSelectRing }) => {
  return (
    <div style={styles.container}>
      <h1>Select Your Ring</h1>
      <div style={styles.grid}>
        {rings.map((ring) => (
          <div key={ring.id} style={styles.card} onClick={() => onSelectRing(ring.path)}>
            <div style={{ ...styles.preview, backgroundColor: ring.color }}></div>
            <h3>{ring.name}</h3>
          </div>
        ))}
      </div>
    </div>
  );
};

const styles = {
  container: {
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f0f0f0',
  },
  grid: {
    display: 'flex',
    gap: '20px',
  },
  card: {
    padding: '20px',
    background: 'white',
    borderRadius: '10px',
    cursor: 'pointer',
    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
    textAlign: 'center',
  },
  preview: {
    width: '100px',
    height: '100px',
    borderRadius: '50%',
    marginBottom: '10px',
    margin: '0 auto',
  }
};

export default RingSelector;