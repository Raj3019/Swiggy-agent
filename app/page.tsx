"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useRef, useEffect, useMemo } from "react";
import type { FileUIPart } from "ai";

export default function Home() {
  // SSR-safe: start with a stable placeholder, then set the real UUID client-side only.
  // Using useEffect avoids server/client mismatch (hydration error).
  const [chatId, setChatId] = useState("init");
  useEffect(() => {
    const stored = sessionStorage.getItem("swiggy_chat_id") ?? crypto.randomUUID();
    sessionStorage.setItem("swiggy_chat_id", stored);
    setChatId(stored);
  }, []);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", body: { chatId } }),
    [chatId]
  );

  const { messages, sendMessage, status } = useChat({ transport, id: chatId });

  const [input, setInput] = useState("");
  const [pendingFile, setPendingFile] = useState<{ dataUrl: string; mimeType: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isLoading = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      setPendingFile({ dataUrl: reader.result as string, mimeType: file.type });
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSend() {
    const text = input.trim();
    if (!text && !pendingFile) return;
    setInput("");

    if (pendingFile) {
      const filePart: FileUIPart = {
        type: "file",
        mediaType: pendingFile.mimeType,
        url: pendingFile.dataUrl,
      };
      setPendingFile(null);
      await sendMessage({ text: text || "What is this? Help me order.", files: [filePart] });
    } else {
      await sendMessage({ text });
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <header
        className="flex items-center gap-3 px-4 py-3 shadow-sm"
        style={{ backgroundColor: "#FC8019" }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-sm font-bold"
            style={{ color: "#FC8019" }}
          >
            S
          </div>
          <div>
            <p className="text-white font-semibold text-sm leading-none">Swiggy AI</p>
            <p className="text-orange-100 text-xs">Food · Instamart · Dineout</p>
          </div>
        </div>
        <span className="ml-auto text-orange-200 text-xs font-mono">{chatId.slice(0, 8)}</span>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-16 space-y-2">
            <p className="text-4xl">🍽️</p>
            <p className="font-medium text-gray-500">Try one of these:</p>
            <div className="space-y-1 text-sm">
              <p>📸 Send a photo of a dish to order it</p>
              <p>🥗 Send a recipe screenshot to order ingredients</p>
              <p>🪑 &quot;Book a table Saturday 8pm Bandra&quot;</p>
            </div>
          </div>
        )}

        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <div key={m.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                  isUser
                    ? "text-white rounded-br-sm"
                    : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm"
                }`}
                style={isUser ? { backgroundColor: "#FC8019" } : {}}
              >
                {Array.isArray(m.parts) &&
                  m.parts.map((part, i) => {
                    if (part.type === "file" && "url" in part) {
                      return (
                        <img
                          key={i}
                          src={part.url as string}
                          alt="Attached"
                          className="rounded-lg max-h-48 mb-2 object-cover"
                        />
                      );
                    }
                    if (part.type === "text" && "text" in part) {
                      return (
                        <p key={i} className="whitespace-pre-wrap leading-relaxed">
                          {part.text as string}
                        </p>
                      );
                    }
                    if (
                      part.type === "tool-invocation" &&
                      "toolInvocation" in part
                    ) {
                      const inv = part.toolInvocation as { toolName: string; state: string };
                      return (
                        <span
                          key={i}
                          className="inline-block text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 mt-1 mr-1"
                        >
                          {inv.state === "result" ? "✓" : "⟳"}{" "}
                          {inv.toolName.replace(/_/g, " ")}
                        </span>
                      );
                    }
                    return null;
                  })}
              </div>
            </div>
          );
        })}

        {status === "submitted" && (
          <div className="flex justify-start items-end gap-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{ backgroundColor: "#FC8019", color: "white" }}
            >
              S
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1.5 items-center">
                {[0, 0.18, 0.36].map((delay, i) => (
                  <span
                    key={i}
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: "#FC8019",
                      animation: "typing-dot 1.2s ease-in-out infinite",
                      animationDelay: `${delay}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Image preview */}
      {pendingFile && (
        <div className="px-4 pb-2 flex items-center gap-2">
          <img
            src={pendingFile.dataUrl}
            alt="Preview"
            className="h-16 w-16 object-cover rounded-lg border border-gray-200"
          />
          <button
            onClick={() => setPendingFile(null)}
            className="text-xs text-gray-400 hover:text-red-500"
          >
            Remove
          </button>
        </div>
      )}

      {/* Input bar */}
      <div className="px-4 py-3 bg-white border-t border-gray-200 flex items-end gap-2">
        <button
          onClick={() => fileRef.current?.click()}
          className="p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-colors shrink-0"
          title="Attach image"
        >
          📎
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder='Try "Book a table Saturday 8pm Bandra" or attach a food photo...'
          rows={1}
          className="flex-1 resize-none rounded-2xl border border-gray-200 px-4 py-2 text-sm outline-none focus:border-orange-400 transition-colors max-h-32"
        />

        <button
          onClick={handleSend}
          disabled={isLoading || (!input.trim() && !pendingFile)}
          className="p-2 rounded-full text-white transition-colors shrink-0 disabled:opacity-40"
          style={{ backgroundColor: "#FC8019" }}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
