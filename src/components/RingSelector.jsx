import React, { useState } from 'react';

const rings = [
  {
    id: 'ring_base',
    name: 'Eternal Elegance',
    path: '/models/ring.glb',
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    description: 'Classic base design'
  },
  {
    id: 'ring_default',
    name: 'Golden Sunburst',
    path: '/models/ring1.glb',
    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    description: 'Radiant gold finish'
  },
  {
    id: 'ring_2',
    name: 'Diamond Radiance',
    path: '/models/ring2.glb',
    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    description: 'Brilliant crystal cut'
  },
  {
    id: 'ring_3',
    name: 'Royal Sapphire',
    path: '/models/ring3.glb',
    gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    description: 'Luxurious blue gem'
  },
  {
    id: 'ring_4',
    name: 'Rose Platinum',
    path: '/models/ring4.glb',
    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    description: 'Premium rose gold'
  },
  {
    id: 'ring_5',
    name: 'Rose Platinum',
    path: '/models/ring5.glb',
    gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    description: 'Premium rose gold'
  },
];

const RingSelector = ({ onSelectRing }) => {
  const [hoveredRing, setHoveredRing] = useState(null);

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Select Your Perfect Ring</h1>
        <p style={styles.subtitle}>Choose from our exquisite collection</p>
      </div>

      <div style={styles.grid}>
        {rings.map((ring) => (
          <div
            key={ring.id}
            style={{
              ...styles.card,
              transform: hoveredRing === ring.id ? 'translateY(-10px) scale(1.05)' : 'translateY(0) scale(1)',
              boxShadow: hoveredRing === ring.id
                ? '0 20px 40px rgba(0,0,0,0.2)'
                : '0 10px 25px rgba(0,0,0,0.1)',
            }}
            onClick={() => onSelectRing(ring.path)}
            onMouseEnter={() => setHoveredRing(ring.id)}
            onMouseLeave={() => setHoveredRing(null)}
          >
            <div style={{ ...styles.preview, background: ring.gradient }}>
              <div style={styles.shimmer}></div>
            </div>
            <h3 style={styles.ringName}>{ring.name}</h3>
            <p style={styles.description}>{ring.description}</p>
            <div style={styles.tryButton}>Try It On</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '40px 20px',
  },
  header: {
    textAlign: 'center',
    marginBottom: '50px',
    color: 'white',
  },
  title: {
    fontSize: '3.5rem',
    fontWeight: '700',
    margin: '0 0 15px 0',
    textShadow: '0 4px 10px rgba(0,0,0,0.3)',
    background: 'linear-gradient(to right, #ffffff, #f0f0f0)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    backgroundClip: 'text',
  },
  subtitle: {
    fontSize: '1.3rem',
    margin: 0,
    opacity: 0.95,
    fontWeight: '300',
    letterSpacing: '1px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '30px',
    maxWidth: '1400px',
    width: '100%',
  },
  card: {
    padding: '30px',
    background: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(10px)',
    borderRadius: '20px',
    cursor: 'pointer',
    textAlign: 'center',
    transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
    border: '2px solid rgba(255, 255, 255, 0.3)',
  },
  preview: {
    width: '140px',
    height: '140px',
    borderRadius: '50%',
    marginBottom: '20px',
    margin: '0 auto 20px',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
  },
  shimmer: {
    position: 'absolute',
    top: '-50%',
    left: '-50%',
    width: '200%',
    height: '200%',
    background: 'linear-gradient(45deg, transparent, rgba(255,255,255,0.3), transparent)',
    animation: 'shimmer 3s infinite',
  },
  ringName: {
    fontSize: '1.4rem',
    fontWeight: '600',
    margin: '0 0 8px 0',
    color: '#2d3748',
    letterSpacing: '0.5px',
  },
  description: {
    fontSize: '0.95rem',
    color: '#718096',
    margin: '0 0 20px 0',
    fontWeight: '400',
  },
  tryButton: {
    padding: '12px 24px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    borderRadius: '25px',
    fontWeight: '600',
    fontSize: '0.95rem',
    display: 'inline-block',
    transition: 'all 0.3s ease',
    letterSpacing: '0.5px',
  }
};

// Add keyframe animation for shimmer effect via CSS injection
const styleSheet = document.styleSheets[0];
try {
  styleSheet.insertRule(`
    @keyframes shimmer {
      0% { transform: translateX(-100%) translateY(-100%) rotate(45deg); }
      100% { transform: translateX(100%) translateY(100%) rotate(45deg); }
    }
  `, styleSheet.cssRules.length);
} catch (e) {
  // Ignore if rule already exists
}

export default RingSelector;