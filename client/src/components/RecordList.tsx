import { useState } from 'react';
import type { RecordsData, SessionRecord } from './Dashboard';
import './RecordList.css';

const API_URL = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8080');

interface RecordListProps {
    records: RecordsData;
    password: string;
    onRefresh: () => void;
    isLoading: boolean;
}

function RecordList({ records, password, onRefresh, isLoading }: RecordListProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedPerson, setExpandedPerson] = useState<string | null>(null);
    const [expandedSession, setExpandedSession] = useState<string | null>(null);
    const [notesContent, setNotesContent] = useState<{ [key: string]: string }>({});
    const [loadingNotes, setLoadingNotes] = useState<string | null>(null);

    const personNames = records ? Object.keys(records) : [];

    // Filter by search query
    const filteredRecords: RecordsData = {};
    const query = searchQuery.toLowerCase();

    for (const person of personNames) {
        const personRecords = records[person];
        // 确保 personRecords 是数组
        if (!Array.isArray(personRecords)) {
            console.warn(`Records for ${person} is not an array:`, personRecords);
            continue;
        }
        const sessions = personRecords.filter(session =>
            person.toLowerCase().includes(query) ||
            session.meetingTitle?.toLowerCase().includes(query) ||
            session.meetingDate?.includes(query)
        );
        if (sessions.length > 0) {
            filteredRecords[person] = sessions;
        }
    }

    const filteredPersonNames = Object.keys(filteredRecords);

    const loadNotes = async (person: string, sessionId: string) => {
        const key = `${person}/${sessionId}`;
        if (notesContent[key]) return;

        setLoadingNotes(key);
        try {
            const response = await fetch(
                `${API_URL}/api/notes/${encodeURIComponent(person)}/${encodeURIComponent(sessionId)}?password=${password}`
            );
            if (response.ok) {
                // 服务器返回纯文本，不是 JSON
                const text = await response.text();
                setNotesContent(prev => ({ ...prev, [key]: text }));
            }
        } catch (error) {
            console.error('Error loading notes:', error);
        } finally {
            setLoadingNotes(null);
        }
    };

    const getAudioUrl = (person: string, sessionId: string) => {
        return `${API_URL}/api/audio/${encodeURIComponent(person)}/${encodeURIComponent(sessionId)}?password=${password}`;
    };

    const handleDelete = async (person: string, session: SessionRecord) => {
        if (!confirm(`Delete 1on1 with ${person} on ${session.meetingDate}?`)) {
            return;
        }

        try {
            const response = await fetch(
                `${API_URL}/api/records/${encodeURIComponent(person)}/${encodeURIComponent(session.sessionId)}?password=${password}`,
                { method: 'DELETE' }
            );
            if (response.ok) {
                onRefresh();
            }
        } catch (error) {
            alert('Error deleting session');
            console.error('Error:', error);
        }
    };

    const togglePerson = (person: string) => {
        setExpandedPerson(expandedPerson === person ? null : person);
        setExpandedSession(null);
    };

    const toggleSession = (sessionKey: string, person: string, sessionId: string, hasNotes: boolean) => {
        if (expandedSession === sessionKey) {
            setExpandedSession(null);
        } else {
            setExpandedSession(sessionKey);
            if (hasNotes) {
                // 使用简单的 sessionId，与服务器端存储路径一致
                loadNotes(person, sessionId);
            }
        }
    };

    if (isLoading) {
        return (
            <div className="record-list">
                <div className="loading">Loading records...</div>
            </div>
        );
    }

    return (
        <div className="record-list">
            <div className="list-header">
                <h2>📂 My 1on1 Records</h2>
            </div>

            <div className="search-box">
                <input
                    type="text"
                    placeholder="🔍 Search by name, title, or date..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            {filteredPersonNames.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">📝</div>
                    <h3>{searchQuery ? 'No matching records' : 'No records yet'}</h3>
                    <p>{searchQuery ? 'Try a different search term' : 'Start recording your first 1on1 meeting!'}</p>
                </div>
            ) : (
                <div className="person-list">
                    {filteredPersonNames.map(person => (
                        <div key={person} className="person-group">
                            <div
                                className={`person-header ${expandedPerson === person ? 'expanded' : ''}`}
                                onClick={() => togglePerson(person)}
                            >
                                <span className="person-icon">👤</span>
                                <span className="person-name">{person}</span>
                                <span className="session-count">{filteredRecords[person].length} sessions</span>
                                <span className="expand-icon">{expandedPerson === person ? '▼' : '▶'}</span>
                            </div>

                            {expandedPerson === person && (
                                <div className="sessions-list">
                                    {filteredRecords[person].map((session) => {
                                        const sessionKey = `${person}/${session.sessionId}`;
                                        // 使用简单的 sessionId，与服务器端存储路径一致
                                        const notesKey = `${person}/${session.sessionId}`;

                                        return (
                                            <div key={session.sessionId} className="session-card">
                                                <div
                                                    className="session-header"
                                                    onClick={() => toggleSession(sessionKey, person, session.sessionId, session.hasNotes)}
                                                >
                                                    <div className="session-info">
                                                        <span className="session-date">📅 {session.meetingDate}</span>
                                                        <span className="session-title">{session.meetingTitle}</span>
                                                        <div className="session-badges">
                                                            {session.hasNotes && <span className="badge notes">📄 Notes</span>}
                                                            {session.hasAudio && <span className="badge audio">🎵 Audio</span>}
                                                        </div>
                                                    </div>
                                                    <div className="session-actions">
                                                        <button
                                                            className="delete-btn"
                                                            onClick={(e) => { e.stopPropagation(); handleDelete(person, session); }}
                                                        >
                                                            🗑️
                                                        </button>
                                                    </div>
                                                </div>

                                                {expandedSession === sessionKey && (
                                                    <div className="session-content">
                                                        {session.hasNotes && (
                                                            <div className="notes-section">
                                                                <h4>📄 Notes</h4>
                                                                {loadingNotes === notesKey ? (
                                                                    <p className="loading-text">Loading...</p>
                                                                ) : (
                                                                    <pre className="notes-text">
                                                                        {notesContent[notesKey] || 'No content'}
                                                                    </pre>
                                                                )}
                                                            </div>
                                                        )}
                                                        {session.hasAudio && (
                                                            <div className="audio-section">
                                                                <h4>🎵 Audio Recording</h4>
                                                                <audio
                                                                    controls
                                                                    src={getAudioUrl(person, session.sessionId)}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default RecordList;
