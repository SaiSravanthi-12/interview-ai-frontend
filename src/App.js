import React, { useState } from "react";
import axios from "axios";
import { AudioRecorder, useAudioRecorder } from "react-audio-voice-recorder";

const backend = "http://127.0.0.1:8081"; // Go backend base URL

export default function App() {
  const [job, setJob] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [transcript, setTranscript] = useState("");
  const [typedAnswer, setTypedAnswer] = useState("");
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const recorderControls = useAudioRecorder();
  const [audioBlob, setAudioBlob] = useState(null);

  const roles = [
    "Custom Job Description",
    "Software Engineer",
    "AI Engineer",
    "Data Scientist",
    "Business Analyst",
    "Product Manager",
  ];

  // 📄 Handle Resume Upload
  const handleResumeUpload = (e) => {
    setResumeFile(e.target.files[0]);
  };

  // 🎯 Generate Interview Question
  const generateQuestion = async (role = job) => {
    if (!resumeFile && !role) return alert("Please upload your resume and choose a job role first.");
    const selectedRole = role || job;

    setJob(selectedRole);
    setQuestion("");
    setEvaluation(null);
    setTranscript("");
    setTypedAnswer("");
    setAudioBlob(null);
    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("job_title", selectedRole);
      formData.append("resume", resumeFile);

      const res = await axios.post(`${backend}/ai/generate-questions`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      let data = res.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          throw new Error("AI response was not valid JSON");
        }
      }

      if (!data.questions || !data.questions.length) {
        throw new Error("No valid questions returned by AI");
      }

      // Just show the first question for now
      setQuestion(data.questions[0].text);
    } catch (err) {
      console.error("❌ Question generation failed:", err);
      setError("Failed to generate question. Please retry.");
    }

    setLoading(false);
  };

  // 🔊 Play Question using TTS
  const playQuestion = async () => {
    if (!question) return;
    try {
      const res = await axios.post(
        `${backend}/ai/tts`,
        { text: question, voice: "en-US-Standard-C", return_type: "file" },
        { responseType: "blob" }
      );
      const audioUrl = URL.createObjectURL(res.data);
      new Audio(audioUrl).play();
    } catch (err) {
      console.error("TTS playback failed:", err);
    }
  };

  // 🎙️ Audio Recording
  const addAudioElement = (blob) => {
    setAudioBlob(blob);
  };

  // 🎧 Convert Audio → Text
  const transcribe = async () => {
    if (!audioBlob) return alert("Please record your answer first.");
    const formData = new FormData();
    formData.append("file", audioBlob, "answer.wav");
    setLoading(true);

    try {
      const res = await axios.post(`${backend}/ai/stt`, formData);
      setTranscript(res.data.transcript);
    } catch (err) {
      alert("Failed to transcribe audio");
      console.error(err);
    }

    setLoading(false);
  };

  // 🧠 Evaluate the user’s answer
  const evaluate = async () => {
    const finalAnswer = transcript || typedAnswer;
    if (!finalAnswer) return alert("Please record or type your answer first.");
    setLoading(true);

    try {
      const res = await axios.post(`${backend}/ai/evaluate`, {
        job_title: job,
        question,
        answer: finalAnswer,
      });
      setEvaluation(res.data);
    } catch (err) {
      alert("Evaluation failed");
      console.error(err);
    }

    setLoading(false);
  };

  // ⏭️ Load next question (after evaluation)
  const nextQuestion = async () => {
    setEvaluation(null);
    await generateQuestion();
  };

  return (
    <div style={styles.page}>
      <h2>🎯 AI Interview Practice</h2>
      <p style={{ color: "#666" }}>Upload your resume and select a job role:</p>

      {/* Resume Upload */}
      <input
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={handleResumeUpload}
        style={styles.fileInput}
      />
      {resumeFile && <p>📄 Uploaded: {resumeFile.name}</p>}

      {/* Job Role Buttons */}
      <div style={styles.roles}>
        {roles.map((r) => (
          <button
            key={r}
            onClick={() => generateQuestion(r)}
            style={{
              ...styles.roleBtn,
              background: job === r ? "#e8f0ff" : "#fff",
              borderColor: job === r ? "#1a73e8" : "#ccc",
              color: job === r ? "#1a73e8" : "#333",
            }}
          >
            {r}
          </button>
        ))}
      </div>

      {loading && <p>⏳ Processing...</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}

      {/* Question Display */}
      {question && (
        <div style={styles.card}>
          <h3>{question}</h3>
          <button onClick={playQuestion} style={styles.audioBtn}>
            🔊 Hear Question
          </button>

          {/* Recorder */}
          <div style={{ marginTop: "15px" }}>
            <AudioRecorder
              onRecordingComplete={addAudioElement}
              recorderControls={recorderControls}
              downloadOnSavePress={false}
              downloadFileExtension="wav"
            />
          </div>

          <div style={{ marginTop: "10px" }}>
            <button onClick={recorderControls.startRecording}>🎙️ Start</button>
            <button onClick={recorderControls.stopRecording}>🛑 Stop</button>
          </div>

          {audioBlob && (
            <button style={{ marginTop: 15 }} onClick={transcribe}>
              🗣️ Transcribe
            </button>
          )}

          {transcript && (
            <div style={styles.transcriptBox}>
              <h4>📝 Transcript</h4>
              <p>{transcript}</p>
            </div>
          )}

          {/* Typed Input */}
          <div style={styles.textInputBox}>
            <h4>⌨️ Or Type Your Answer</h4>
            <textarea
              rows="4"
              placeholder="Type your answer here..."
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              style={styles.textarea}
            ></textarea>
          </div>

          {(transcript || typedAnswer) && (
            <button onClick={evaluate} style={{ marginTop: 15 }}>
              💬 Evaluate
            </button>
          )}

          {/* Evaluation Feedback */}
          {evaluation && (
            <div style={styles.feedbackBox}>
              <h4>🧠 Feedback</h4>
              <p>
                <b>Score:</b> {evaluation.score || "N/A"} / 100
              </p>
              <p>
                <b>Strengths:</b> {evaluation.strengths?.join(", ")}
              </p>
              <p>
                <b>Improvements:</b> {evaluation.improvements?.join(", ")}
              </p>

              <h4>Sample Response</h4>
              <p>{evaluation.sample_response}</p>

              {/* ⏭️ Next Question Button */}
              <button style={styles.nextBtn} onClick={nextQuestion}>
                ⏭️ Next Question
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    maxWidth: "700px",
    margin: "auto",
    textAlign: "center",
    fontFamily: "Poppins, Arial, sans-serif",
    padding: "20px",
  },
  fileInput: { marginBottom: "15px" },
  roles: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    justifyContent: "center",
    marginBottom: "20px",
  },
  roleBtn: {
    padding: "8px 14px",
    borderRadius: "20px",
    border: "1px solid #ccc",
    cursor: "pointer",
    fontSize: "14px",
  },
  card: {
    background: "#fff",
    borderRadius: "12px",
    padding: "20px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
    textAlign: "center",
  },
  audioBtn: {
    background: "#1a73e8",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "8px 16px",
    cursor: "pointer",
  },
  transcriptBox: {
    background: "#f5f5f5",
    padding: "10px",
    borderRadius: "8px",
    marginTop: "15px",
  },
  textInputBox: {
    marginTop: "20px",
  },
  textarea: {
    width: "100%",
    borderRadius: "8px",
    border: "1px solid #ccc",
    padding: "10px",
    fontSize: "14px",
    resize: "none",
  },
  feedbackBox: {
    background: "#f9fff9",
    border: "1px solid #cfc",
    padding: "15px",
    marginTop: "20px",
    borderRadius: "10px",
    textAlign: "left",
  },
  nextBtn: {
    background: "#2563eb",
    color: "white",
    padding: "10px 18px",
    border: "none",
    borderRadius: "8px",
    marginTop: "15px",
    cursor: "pointer",
    fontWeight: "500",
  },
};
