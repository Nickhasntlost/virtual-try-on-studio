import React, { useState } from 'react';
import RingSelector from './components/RingSelector';
import ARView from './components/ARView';

function App() {
  const [selectedRing, setSelectedRing] = useState(null);

  return (
    <div className="App">
      {!selectedRing ? (
        <RingSelector onSelectRing={(path) => setSelectedRing(path)} />
      ) : (
        <ARView 
          selectedRingPath={selectedRing} 
          onBack={() => setSelectedRing(null)} 
        />
      )}
    </div>
  );
}

export default App;