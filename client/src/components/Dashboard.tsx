import { useState, useEffect } from 'react';
import './Dashboard.css';
import Recorder from './Recorder';
import RecordList from './RecordList';

const API_URL = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8080');

interface DashboardProps {
    password: string;
    onLogout: () => void;
}

export interface SessionRecord {
    personName: string;
    meetingTitle: string;
    meetingDate: string;
    sessionId: string;
    hasNotes: boolean;
    hasAudio: boolean;
    updatedAt?: string;
    files?: string[];
}

export interface RecordsData {
    [personName: string]: SessionRecord[];
}

function Dashboard({ password, onLogout }: DashboardProps) {
    const [records, setRecords] = useState<RecordsData>({});
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'record' | 'list'>('record');

    const fetchRecords = async () => {
        try {
            const response = await fetch(`${API_URL}/api/records?password=${password}`);
            if (response.ok) {
                const data = await response.json();
                setRecords(data.records || {});
            } else {
                console.error('Failed to fetch records:', response.status, response.statusText);
            }
        } catch (err) {
            console.error('Error fetching records:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchRecords();
    }, []);

    const handleUploadComplete = () => {
        fetchRecords();
    };

    // Count total sessions across all people
    const totalSessions = Object.values(records).reduce((acc, sessions) => acc + sessions.length, 0);

    return (
        <div className="dashboard">
            <header className="dashboard-header">
                <div className="header-content">
                    <h1>🎤 Team 1on1 Recorder</h1>
                    <button onClick={onLogout} className="logout-btn">
                        Logout
                    </button>
                </div>
            </header>

            <div className="dashboard-tabs">
                <button
                    className={`tab ${activeTab === 'record' ? 'active' : ''}`}
                    onClick={() => setActiveTab('record')}
                >
                    📝 New Record
                </button>
                <button
                    className={`tab ${activeTab === 'list' ? 'active' : ''}`}
                    onClick={() => setActiveTab('list')}
                >
                    📂 My Records ({totalSessions})
                </button>
            </div>

            <main className="dashboard-content">
                {activeTab === 'record' ? (
                    <Recorder password={password} onUploadComplete={handleUploadComplete} />
                ) : (
                    <RecordList
                        records={records}
                        password={password}
                        onRefresh={fetchRecords}
                        isLoading={isLoading}
                    />
                )}
            </main>
        </div>
    );
}

export default Dashboard;
