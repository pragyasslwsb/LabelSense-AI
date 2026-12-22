import { useState } from "react";
import { Send, Bot, User, LoaderCircle } from "lucide-react";
import "./FoodAssistant.css";

export default function FoodAssistant({ product }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(value = question) {
    const message = value.trim();
    if (!message || loading) return;

    const updatedMessages = [...messages, { role: "user", text: message }];
    setMessages(updatedMessages);
    setQuestion("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          product,
          history: messages.slice(-8),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to get an answer.");
      }

      setMessages([
        ...updatedMessages,
        { role: "assistant", text: data.answer },
      ]);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="food-assistant">
      <div className="fa-header">
        <div className="fa-avatar"><Bot size={23} /></div>
        <div>
          <h2>Food AI Assistant</h2>
          <p>Ask anything about your scanned food product</p>
        </div>
      </div>

      <div className="fa-messages">
        {messages.length === 0 && (
          <div className="fa-welcome">
            <Bot size={30} />
            <h3>What would you like to know?</h3>
            <p>Ask questions about ingredients, nutrition, sugar, additives and more.</p>
            <div className="fa-suggestions">
              {[
                "Is this product healthy?",
                "Explain its ingredients.",
                "How much sugar does it contain?",
                "What are its nutritional concerns?",
              ].map((item) => (
                <button key={item} onClick={() => sendMessage(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((item, index) => (
          <div className={`fa-message ${item.role}`} key={index}>
            <span className="fa-message-icon">
              {item.role === "user" ? <User size={17} /> : <Bot size={17} />}
            </span>
            <p>{item.text}</p>
          </div>
        ))}

        {loading && (
          <div className="fa-loading">
            <LoaderCircle size={18} className="fa-spin" />
            Analysing your question...
          </div>
        )}

        {error && <p className="fa-error">{error}</p>}
      </div>

      <form
        className="fa-input-area"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about this food..."
          disabled={loading}
        />
        <button type="submit" disabled={loading || !question.trim()}>
          <Send size={19} />
        </button>
      </form>

      <p className="fa-disclaimer">
        Answers are based on available label information. Always verify allergy information on the packaging.
      </p>
    </section>
  );
}
