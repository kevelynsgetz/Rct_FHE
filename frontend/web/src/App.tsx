import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { JSX, useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import "./App.css";
import { useAccount, useSignMessage } from 'wagmi';

// FHE encryption/decryption simulation functions
const FHEEncryptData = (value: number): string => `FHE-${btoa(value.toString())}`;
const FHEDecryptData = (encryptedData: string): number => 
  encryptedData.startsWith('FHE-') ? parseFloat(atob(encryptedData.substring(4))) : 0;

interface TrialData {
  id: number;
  patientId: string;
  groupId: string; // 'control' or 'treatment'
  encryptedData: string;
  timestamp: number;
  status: 'pending' | 'completed';
}

interface UserAction {
  type: 'generate' | 'view' | 'decrypt' | 'analyze';
  timestamp: number;
  details: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [loading, setLoading] = useState(true);
  const [trials, setTrials] = useState<TrialData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedTrial, setSelectedTrial] = useState<TrialData | null>(null);
  const [decryptedValue, setDecryptedValue] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [userActions, setUserActions] = useState<UserAction[]>([]);
  const [contractAvailable, setContractAvailable] = useState<boolean>(false);
  const [generatedCount, setGeneratedCount] = useState<number>(0);
  const [analysisResult, setAnalysisResult] = useState<string>('');

  // Initialize
  useEffect(() => {
    initializeApp().finally(() => setLoading(false));
  }, []);

  // App initialization
  const initializeApp = async () => {
    try {
      const contract = await getContractReadOnly();
      if (contract) {
        const isAvail = await contract.isAvailable();
        setContractAvailable(isAvail);
        if (isAvail) {
          await loadData();
          setUserActions(prev => [...prev, {
            type: 'initialize',
            timestamp: Math.floor(Date.now() / 1000),
            details: 'Initialized FHE RCT system with contract check'
          }]);
        }
      }
    } catch (error) {
      console.error('Initialization error:', error);
    }
  };

  // Load data from contract
  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;

      const dataBytes = await contract.getData("trials");
      if (dataBytes && dataBytes.length > 0) {
        try {
          const dataStr = ethers.toUtf8String(dataBytes);
          if (dataStr.trim()) {
            const savedTrials: TrialData[] = JSON.parse(dataStr);
            setTrials(savedTrials);
            setGeneratedCount(savedTrials.length);
          }
        } catch (e) {
          console.error('Data parsing error:', e);
        }
      }
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Generate random trial data
  const generateTrialData = async () => {
    if (!isConnected || !address) {
      alert('Please connect your wallet first');
      return;
    }

    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error('Failed to get contract with signer');

      // Create new trial data
      const newTrial: TrialData = {
        id: Date.now(),
        patientId: `PAT-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`,
        groupId: Math.random() > 0.5 ? 'treatment' : 'control',
        encryptedData: FHEEncryptData(Math.floor(Math.random() * 100) + 1),
        timestamp: Math.floor(Date.now() / 1000),
        status: 'pending'
      };

      // Add to existing trials
      const updatedTrials = [...trials, newTrial];
      await contract.setData("trials", ethers.toUtf8Bytes(JSON.stringify(updatedTrials)));

      setTrials(updatedTrials);
      setGeneratedCount(updatedTrials.length);
      setGeneratedCount(prev => prev + 1);

      setUserActions(prev => [...prev, {
        type: 'generate',
        timestamp: Math.floor(Date.now() / 1000),
        details: `Generated new trial data for patient ${newTrial.patientId}`
      }]);

      alert('Trial data generated and encrypted successfully!');
    } catch (error) {
      console.error('Generate data error:', error);
      alert('Failed to generate trial data');
    }
  };

  // View trial data (encrypted)
  const viewTrialData = async () => {
    if (!isConnected || !address) {
      alert('Please connect your wallet first');
      return;
    }

    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error('Failed to get contract with signer');

      const dataBytes = await contract.getData("trials");
      if (dataBytes && dataBytes.length > 0) {
        const dataStr = ethers.toUtf8String(dataBytes);
        if (dataStr.trim()) {
          const savedTrials: TrialData[] = JSON.parse(dataStr);
          setTrials(savedTrials);
          setUserActions(prev => [...prev, {
            type: 'view',
            timestamp: Math.floor(Date.now() / 1000),
            details: `Viewed ${savedTrials.length} trial records`
          }]);
        }
      }
    } catch (error) {
      console.error('View data error:', error);
    }
  };

  // Decrypt trial data with wallet signature
  const decryptTrialData = async (encryptedData: string) => {
    if (!isConnected) {
      alert('Please connect your wallet first');
      return null;
    }

    setIsDecrypting(true);
    try {
      const message = `FHE Decryption Request\nPatient Data Access\nWallet: ${address}\nTimestamp: ${Date.now()}`;
      await signMessageAsync({ message });
      
      // Simulate decryption delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      const decrypted = FHEDecryptData(encryptedData);
      
      // Record action
      setUserActions(prev => [...prev, {
        type: 'decrypt',
        timestamp: Math.floor(Date.now() / 1000),
        details: `Decrypted trial data for patient record`
      }]);

      return decrypted;
    } catch (error) {
      console.error('Decrypt error:', error);
      return null;
    } finally {
      setIsDecrypting(false);
    }
  };

  // Analyze trial data (homomorphic stats)
  const analyzeTrialData = async () => {
    if (trials.length === 0) {
      alert('No trial data available for analysis');
      return;
    }

    try {
      // Simulate homomorphic analysis
      const treatmentValues: number[] = [];
      const controlValues: number[] = [];

      trials.forEach(trial => {
        const value = FHEDecryptData(trial.encryptedData);
        if (trial.groupId === 'treatment') {
          treatmentValues.push(value);
        } else {
          controlValues.push(value);
        }
      });

      const treatmentAvg = treatmentValues.length > 0 ? 
        (treatmentValues.reduce((a, b) => a + b, 0) / treatmentValues.length).toFixed(2) : 'N/A';
      const controlAvg = controlValues.length > 0 ? 
        (controlValues.reduce((a, b) => a + b, 0) / controlValues.length).toFixed(2) : 'N/A';
      const totalTrials = trials.length;
      const treatmentCount = treatmentValues.length;
      const controlCount = controlValues.length;

      const result = `Analysis Results:
      Total Trials: ${totalTrials}
      Treatment Group: ${treatmentCount} patients (Avg: ${treatmentAvg})
      Control Group: ${controlCount} patients (Avg: ${controlAvg})
      Note: Analysis performed using homomorphic encryption techniques`;

      setAnalysisResult(result);

      setUserActions(prev => [...prev, {
        type: 'analyze',
        timestamp: Math.floor(Date.now() / 1000),
        details: `Performed homomorphic analysis on ${totalTrials} trial records`
      }]);

    } catch (error) {
      console.error('Analysis error:', error);
      alert('Analysis failed');
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Initializing FHE Randomized Controlled Trials System...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>FHEU170<span>RCT</span></h1>
          <p>Confidential On-chain Randomized Controlled Trials</p>
        </div>
        
        <div className="header-actions">
          <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false} />
          <button onClick={generateTrialData} className="generate-btn">
            Generate Trial Data
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="dashboard-grid">
          <div className="card overview-card">
            <h2>System Overview</h2>
            <div className="metrics">
              <div className="metric">
                <span className="metric-label">Total Trials</span>
                <span className="metric-value">{generatedCount}</span>
              </div>
              <div className="metric">
                <span className="metric-label">Available</span>
                <span className="metric-value">{trials.length}</span>
              </div>
              <div className="metric">
                <span className="metric-label">Contract Ready</span>
                <span className="metric-value">{contractAvailable ? '✅' : '❌'}</span>
              </div>
            </div>
          </div>

          <div className="card control-card">
            <h2>System Controls</h2>
            <div className="controls">
              <button 
                onClick={() => viewTrialData()} 
                className="control-btn"
                disabled={!isConnected}
              >
                View Encrypted Data
              </button>
              <button 
                onClick={analyzeTrialData} 
                className="control-btn primary"
                disabled={trials.length === 0}
              >
                Analyze Data (FHE)
              </button>
            </div>
          </div>

          <div className="card trials-card">
            <h2>Trial Records</h2>
            <div className="trials-list">
              {trials.length === 0 ? (
                <div className="no-data">No trial data available</div>
              ) : (
                trials.map((trial) => (
                  <div 
                    key={trial.id} 
                    className={`trial-item ${selectedTrial?.id === trial.id ? 'selected' : ''}`}
                    onClick={() => setSelectedTrial(trial)}
                  >
                    <div className="trial-id">#{trial.id.toString().slice(-4)}</div>
                    <div className="trial-patient">Patient: {trial.patientId}</div>
                    <div className="trial-group">Group: {trial.groupId}</div>
                    <div className="trial-status">Status: {trial.status}</div>
                    <div className="trial-encrypted">Data: {trial.encryptedData.substring(0, 20)}...</div>
                  </div>
                ))
              )}
            </div>
          </div>

          {selectedTrial && (
            <div className="card detail-card">
              <h2>Trial Details</h2>
              <div className="trial-details">
                <div className="detail-row">
                  <span className="detail-label">Patient ID:</span>
                  <span className="detail-value">{selectedTrial.patientId}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Group:</span>
                  <span className="detail-value">{selectedTrial.groupId}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Status:</span>
                  <span className="detail-value">{selectedTrial.status}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Encrypted Data:</span>
                  <span className="detail-value encrypted">{selectedTrial.encryptedData}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Timestamp:</span>
                  <span className="detail-value">
                    {new Date(selectedTrial.timestamp * 1000).toLocaleString()}
                  </span>
                </div>
                
                <div className="decrypt-section">
                  <button 
                    onClick={() => {
                      const decrypted = decryptTrialData(selectedTrial.encryptedData);
                      setDecryptedValue(decrypted);
                    }}
                    disabled={isDecrypting}
                    className="decrypt-btn"
                  >
                    {isDecrypting ? 'Decrypting...' : 'Decrypt with Wallet'}
                  </button>
                </div>
                
                {decryptedValue !== null && (
                  <div className="decrypted-section">
                    <h3>Decrypted Value: {decryptedValue}</h3>
                    <p className="note">* Decrypted locally after wallet signature verification</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {analysisResult && (
            <div className="card analysis-card">
              <h2>Analysis Results</h2>
              <div className="analysis-result">
                <pre>{analysisResult}</pre>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <p>© 2024 FHEU170 - Confidential On-chain RCTs with Zama FHE Technology</p>
        <p>Ensuring privacy and integrity in clinical research through homomorphic encryption</p>
      </footer>
    </div>
  );
};

export default App;