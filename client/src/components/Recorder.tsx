import { useState, useRef } from 'react';
import './Recorder.css';

const API_URL = import.meta.env.PROD ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8080');

interface RecorderProps {
    password: string;
    onUploadComplete: () => void;
}

// Generate unique session ID
const generateSessionId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
};

function Recorder({ password, onUploadComplete }: RecorderProps) {
    const [personName, setPersonName] = useState('');
    const [textNote, setTextNote] = useState('');
    const [isRecording, setIsRecording] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [audioURL, setAudioURL] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [meetingTitle, setMeetingTitle] = useState('');
    const [meetingDate, setMeetingDate] = useState(new Date().toISOString().split('T')[0]);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const mimeTypeRef = useRef<string>('');

    const getSupportedMimeType = () => {
        const types = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4',
            'audio/x-m4a'
        ];
        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) return type;
        }
        return '';
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            const mimeType = getSupportedMimeType();
            mimeTypeRef.current = mimeType;
            console.log('[Recorder] Using MIME type:', mimeType || 'default');

            const options = mimeType ? { mimeType } : undefined;
            const mediaRecorder = new MediaRecorder(stream, options);

            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const type = mimeTypeRef.current || 'audio/webm';
                const audioBlob = new Blob(audioChunksRef.current, { type });
                const audioUrl = URL.createObjectURL(audioBlob);
                setAudioURL(audioUrl);
            };

            mediaRecorder.start();
            setIsRecording(true);
            setIsPaused(false);
        } catch (error) {
            alert('Error accessing microphone. Please allow microphone access.');
            console.error('Error:', error);
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
            setIsRecording(false);
            setIsPaused(false);
        }
    };

    const pauseRecording = () => {
        if (mediaRecorderRef.current && isRecording && !isPaused) {
            mediaRecorderRef.current.pause();
            setIsPaused(true);
        }
    };

    const resumeRecording = () => {
        if (mediaRecorderRef.current && isRecording && isPaused) {
            mediaRecorderRef.current.resume();
            setIsPaused(false);
        }
    };

    const handleSave = async () => {
        if (!personName.trim()) {
            alert('Please enter the team member name');
            return;
        }
        if (!meetingTitle.trim()) {
            alert('Please enter a meeting title');
            return;
        }

        setIsUploading(true);
        const sessionId = generateSessionId();

        try {
            // 准备音频文件（如果有）
            // 准备音频文件（如果有）
            let audioFile: File | undefined;
            if (audioURL && audioChunksRef.current.length > 0) {
                const mimeType = mimeTypeRef.current || 'audio/webm';
                // Determine extension based on MIME type
                // Safari typically uses audio/mp4 or audio/x-m4a
                const ext = (mimeType.includes('mp4') || mimeType.includes('m4a') || mimeType.includes('aac')) ? 'mp4' : 'webm';

                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
                audioFile = new File([audioBlob], `audio.${ext}`, { type: mimeType });
            }

            // 一次性上传所有数据
            await uploadRecord(
                sessionId,
                audioFile,
                textNote.trim() || undefined
            );

            // Reset form
            setTextNote('');
            setAudioURL('');
            setMeetingTitle('');
            setMeetingDate(new Date().toISOString().split('T')[0]);
            audioChunksRef.current = [];
            // Keep personName for convenience when doing multiple 1on1s with same person

            alert('1on1 record saved successfully!');
            onUploadComplete();
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            alert(`Error saving record: ${errorMessage}`);
            console.error('Error:', error);
        } finally {
            setIsUploading(false);
        }
    };

    const uploadRecord = async (sessionId: string, audioFile?: File, notesText?: string) => {
        const formData = new FormData();
        formData.append('password', password);
        formData.append('personName', personName.trim());
        formData.append('sessionId', sessionId);
        formData.append('meetingTitle', meetingTitle.trim());
        formData.append('meetingDate', meetingDate);

        // 服务器期望 'audio' 字段用于音频文件
        if (audioFile) {
            formData.append('audio', audioFile);
        }

        // 服务器期望 'notes' 字段用于文本内容
        if (notesText) {
            formData.append('notes', notesText);
        }

        const response = await fetch(`${API_URL}/api/upload`, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Upload failed:', response.status, errorData);
            throw new Error(errorData.error || `Upload failed with status ${response.status}`);
        }
    };

    return (
        <div className="recorder">
            <div className="recorder-card">
                <h2>📝 New 1on1 Meeting Record</h2>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="person-name">Team Member *</label>
                        <input
                            type="text"
                            id="person-name"
                            value={personName}
                            onChange={(e) => setPersonName(e.target.value)}
                            placeholder="e.g., John Doe"
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="meeting-date">Date</label>
                        <input
                            type="date"
                            id="meeting-date"
                            value={meetingDate}
                            onChange={(e) => setMeetingDate(e.target.value)}
                        />
                    </div>
                </div>

                <div className="form-group">
                    <label htmlFor="meeting-title">Meeting Title *</label>
                    <input
                        type="text"
                        id="meeting-title"
                        value={meetingTitle}
                        onChange={(e) => setMeetingTitle(e.target.value)}
                        placeholder="e.g., Weekly Sync, Performance Review"
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="text-note">Text Notes</label>
                    <textarea
                        id="text-note"
                        value={textNote}
                        onChange={(e) => setTextNote(e.target.value)}
                        placeholder="Type your meeting notes here..."
                        rows={8}
                    />
                </div>

                <div className="audio-section">
                    <h3>🎙️ Audio Recording</h3>

                    <div className="audio-controls">
                        {!isRecording ? (
                            <button onClick={startRecording} className="record-btn">
                                🔴 Start Recording
                            </button>
                        ) : (
                            <>
                                {!isPaused ? (
                                    <button onClick={pauseRecording} className="pause-btn">
                                        ⏸️ Pause
                                    </button>
                                ) : (
                                    <button onClick={resumeRecording} className="resume-btn">
                                        ▶️ Resume
                                    </button>
                                )}
                                <button onClick={stopRecording} className="stop-btn">
                                    ⏹️ Stop
                                </button>
                            </>
                        )}
                    </div>

                    {isRecording && (
                        <div className={`recording-indicator ${isPaused ? 'paused' : ''}`}>
                            <span className={isPaused ? 'paused-icon' : 'pulse'}></span>
                            {isPaused ? 'Recording paused' : 'Recording in progress...'}
                        </div>
                    )}

                    {audioURL && (
                        <div className="audio-player">
                            <audio controls src={audioURL} />
                        </div>
                    )}
                </div>

                <div className="action-buttons">
                    <button
                        onClick={handleSave}
                        className="save-btn"
                        disabled={isUploading || (!textNote.trim() && !audioURL) || !meetingTitle.trim() || !personName.trim()}
                    >
                        {isUploading ? '💾 Saving...' : '💾 Save Record'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default Recorder;
