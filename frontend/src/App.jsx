import { useState, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api/suggestions";

const CATEGORIES = ["Campus", "Education", "Events", "Facilities", "Other"];

const STATUS_STYLES = {
  Pending: "bg-amber-50 text-amber-800 border border-amber-200",
  Approved: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  Rejected: "bg-rose-50 text-rose-800 border border-rose-200",
};

export default function App() {
  const [view, setView] = useState("student"); // "student" | "admin-login" | "admin"
  const [isAdmin, setIsAdmin] = useState(false);

  // Suggestions data
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Track voted suggestion IDs in localStorage (1 vote per suggestion per browser)
  const [votedIds, setVotedIds] = useState(() => {
    try {
      const saved = localStorage.getItem("lju_voted_suggestions");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [votingId, setVotingId] = useState(null);

  // Student form state
  const [formData, setFormData] = useState({
    studentName: "",
    studentId: "",
    phoneNumber: "",
    title: "",
    category: "Campus",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Student status tracker & community sort
  const [lookupId, setLookupId] = useState("");
  const [studentSort, setStudentSort] = useState("votes"); // "votes" | "newest"

  // Admin login state
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Admin dashboard filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [adminSort, setAdminSort] = useState("votes"); // "votes" | "newest"

  const fetchSuggestions = async () => {
    setLoading(true);
    try {
      const res = await fetch(API);
      const data = await res.json();
      if (Array.isArray(data)) {
        setSuggestions(data);
      }
    } catch (err) {
      console.error("Failed to fetch suggestions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
  }, []);

  // Form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (!/^\d{10}$/.test(formData.phoneNumber)) {
      setFeedback({ type: "error", text: "Please enter a valid 10-digit phone number." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to submit suggestion.");
      }

      setFeedback({
        type: "success",
        text: "Suggestion submitted successfully! You can track its status below.",
      });
      setLookupId(formData.studentId);
      setFormData({
        studentName: "",
        studentId: "",
        phoneNumber: "",
        title: "",
        category: "Campus",
        description: "",
      });
      fetchSuggestions();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Something went wrong." });
    } finally {
      setSubmitting(false);
    }
  };

  // Student upvote handler
  const handleVote = async (id) => {
    if (votedIds.includes(id) || votingId === id) return;

    setVotingId(id);
    try {
      const res = await fetch(`${API}/${id}/vote`, {
        method: "PATCH",
      });
      if (res.ok) {
        const updated = await res.json();
        setSuggestions((prev) =>
          prev.map((item) => ((item.id || item._id) === id ? updated : item))
        );
        const nextVoted = [...votedIds, id];
        setVotedIds(nextVoted);
        localStorage.setItem("lju_voted_suggestions", JSON.stringify(nextVoted));
      }
    } catch (err) {
      console.error("Failed to vote:", err);
    } finally {
      setVotingId(null);
    }
  };

  // Admin login
  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (password === "Admin@123") {
      setIsAdmin(true);
      setView("admin");
      setPassword("");
      setLoginError("");
    } else {
      setLoginError("Incorrect password. Please try again.");
    }
  };

  const handleLogout = () => {
    setIsAdmin(false);
    setView("student");
  };

  // Admin status update
  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await fetch(`${API}/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchSuggestions();
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  // Admin delete
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this suggestion?")) return;
    try {
      const res = await fetch(`${API}/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchSuggestions();
      }
    } catch (err) {
      console.error("Failed to delete suggestion:", err);
    }
  };

  // Student lookup filtered list
  const studentTrackedList = lookupId.trim()
    ? suggestions.filter(
        (s) => s.studentId?.toLowerCase() === lookupId.trim().toLowerCase()
      )
    : [];

  // Community suggestions list (sorted)
  const communityList = [...suggestions].sort((a, b) => {
    if (studentSort === "votes") {
      return (b.votes || 0) - (a.votes || 0);
    }
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  // Admin filtered & sorted list
  const adminFilteredList = suggestions
    .filter((s) => {
      const matchesStatus = statusFilter === "All" || s.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        s.studentName?.toLowerCase().includes(q) ||
        s.studentId?.toLowerCase().includes(q) ||
        s.phoneNumber?.toLowerCase().includes(q) ||
        s.title?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    })
    .sort((a, b) => {
      if (adminSort === "votes") {
        return (b.votes || 0) - (a.votes || 0);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  // Admin stats
  const totalCount = suggestions.length;
  const pendingCount = suggestions.filter((s) => s.status === "Pending").length;
  const approvedCount = suggestions.filter((s) => s.status === "Approved").length;
  const rejectedCount = suggestions.filter((s) => s.status === "Rejected").length;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div
            onClick={() => setView("student")}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-800 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              LJ
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-stone-900 leading-none">
                LJU&apos;s SuggestionBox
              </h1>
              <p className="text-[11px] text-stone-500 mt-0.5 hidden sm:block">
                Campus Feedback &amp; Ideas Portal
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <button
              onClick={() => setView("student")}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                view === "student"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              Student Portal
            </button>

            <button
              onClick={() => setView(isAdmin ? "admin" : "admin-login")}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                view === "admin" || view === "admin-login"
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              Admin
            </button>

            {isAdmin && (
              <button
                onClick={handleLogout}
                className="px-3 py-2 rounded-lg text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
              >
                Logout
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* ================= STUDENT PORTAL ================= */}
        {view === "student" && (
          <div className="space-y-8">
            {/* Hero Banner */}
            <section className="rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white p-6 sm:p-8 shadow-md">
              <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/15 text-emerald-100 px-3 py-1 rounded-full mb-3">
                Student Voice Matters
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Share &amp; Vote on Ideas to Improve Campus Life
              </h2>
              <p className="text-emerald-100/90 text-sm sm:text-base mt-2 max-w-2xl">
                Submit your own suggestion or upvote ideas from fellow students so the
                administration knows what matters most.
              </p>
            </section>

            {/* Submission Form Card */}
            <section className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-8">
              <div className="mb-6 pb-4 border-b border-stone-100">
                <h3 className="text-xl font-bold text-stone-900">Submit a Suggestion</h3>
                <p className="text-sm text-stone-500 mt-1">
                  All fields are required. Please provide clear and constructive details.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Student Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Anju Marwada"
                      value={formData.studentName}
                      onChange={(e) =>
                        setFormData({ ...formData, studentName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Student ID / Roll No.
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., C_52"
                      value={formData.studentId}
                      onChange={(e) =>
                        setFormData({ ...formData, studentId: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Phone Number (10 Digits)
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="10-digit mobile number"
                      value={formData.phoneNumber}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          phoneNumber: e.target.value.replace(/\D/g, "").slice(0, 10),
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-1.5">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1.5">
                    Suggestion Title
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Brief headline for your suggestion"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700 mb-1.5">
                    Description
                  </label>
                  <textarea
                    rows="4"
                    required
                    placeholder="Explain your idea or concern in detail..."
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition resize-y"
                  />
                </div>

                {feedback.text && (
                  <div
                    className={`px-4 py-3 rounded-xl text-sm font-medium ${
                      feedback.type === "success"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-7 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Suggestion"}
                </button>
              </form>
            </section>

            {/* NEW: Community Suggestions & Voting Section */}
            <section className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-xl font-bold text-stone-900">
                    All Student Suggestions
                  </h3>
                  <p className="text-sm text-stone-500 mt-1">
                    Vote for the ideas you support to help prioritize them for review.
                  </p>
                </div>

                <select
                  value={studentSort}
                  onChange={(e) => setStudentSort(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-stone-300 bg-stone-50 text-sm text-stone-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                >
                  <option value="votes">Sort: Most Voted</option>
                  <option value="newest">Sort: Newest First</option>
                </select>
              </div>

              {loading ? (
                <p className="text-sm text-stone-500 text-center py-8">
                  Loading suggestions...
                </p>
              ) : communityList.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-8 bg-stone-50 rounded-xl border border-stone-200">
                  No suggestions yet. Be the first to share an idea!
                </p>
              ) : (
                <div className="space-y-4">
                  {communityList.map((item) => {
                    const itemId = item.id || item._id;
                    const hasVoted = votedIds.includes(itemId);
                    const voteCount = item.votes || 0;

                    return (
                      <div
                        key={itemId}
                        className="p-5 rounded-xl border border-stone-200 bg-stone-50/50 hover:bg-white transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-stone-200/80 text-stone-700">
                              {item.category}
                            </span>
                            <span
                              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                                STATUS_STYLES[item.status] || STATUS_STYLES.Pending
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <h4 className="font-bold text-stone-900 text-base">
                            {item.title}
                          </h4>
                          <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                            {item.description}
                          </p>
                          <p className="text-xs text-stone-400 mt-2.5">
                            By {item.studentName} •{" "}
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString()
                              : ""}
                          </p>
                        </div>

                        {/* Vote Button */}
                        <div className="shrink-0 flex sm:flex-col items-center gap-2">
                          <button
                            onClick={() => handleVote(itemId)}
                            disabled={hasVoted || votingId === itemId}
                            className={`px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition cursor-pointer ${
                              hasVoted
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-300 cursor-default"
                                : "bg-emerald-800 hover:bg-emerald-900 text-white shadow-sm"
                            }`}
                          >
                            <span>{hasVoted ? "✓ Voted" : "▲ Vote"}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                hasVoted
                                  ? "bg-emerald-200/70 text-emerald-900"
                                  : "bg-white/20 text-white"
                              }`}
                            >
                              {voteCount}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Status Tracker Card */}
            <section className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 sm:p-8">
              <div className="mb-5">
                <h3 className="text-xl font-bold text-stone-900">
                  Check Your Suggestion Status
                </h3>
                <p className="text-sm text-stone-500 mt-1">
                  Enter your Student ID to see all suggestions you have submitted.
                </p>
              </div>

              <input
                type="text"
                placeholder="Enter your Student ID (e.g., C_52)..."
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
              />

              {lookupId.trim() && (
                <div className="mt-6 space-y-3">
                  {studentTrackedList.length === 0 ? (
                    <p className="text-sm text-stone-500 bg-stone-50 border border-stone-200 rounded-xl p-4 text-center">
                      No suggestions found for Student ID{" "}
                      <span className="font-semibold text-stone-700">{lookupId}</span>.
                    </p>
                  ) : (
                    studentTrackedList.map((item) => {
                      const itemId = item.id || item._id;
                      return (
                        <div
                          key={itemId}
                          className="p-4 sm:p-5 rounded-xl border border-stone-200 bg-stone-50/60 hover:bg-white transition"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-md bg-stone-200/80 text-stone-700 mb-1.5">
                                {item.category}
                              </span>
                              <h4 className="font-semibold text-stone-900 text-base">
                                {item.title}
                              </h4>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-200/80 text-stone-700">
                                ▲ {item.votes || 0} Votes
                              </span>
                              <span
                                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                                  STATUS_STYLES[item.status] || STATUS_STYLES.Pending
                                }`}
                              >
                                {item.status}
                              </span>
                            </div>
                          </div>
                          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                            {item.description}
                          </p>
                          <p className="text-xs text-stone-400 mt-3">
                            Submitted on{" "}
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleString()
                              : "Just now"}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================= ADMIN LOGIN ================= */}
        {view === "admin-login" && (
          <div className="max-w-md mx-auto mt-10 bg-white rounded-2xl border border-stone-200 shadow-sm p-7 sm:p-8">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center font-bold text-lg mb-5">
              🔒
            </div>
            <h2 className="text-2xl font-bold text-stone-900">Admin Sign In</h2>
            <p className="text-sm text-stone-500 mt-1 mb-6">
              Enter the administrator password to manage student suggestions.
            </p>

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700 mb-1.5">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
                />
              </div>

              {loginError && (
                <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 px-3.5 py-2.5 rounded-xl">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
              >
                Access Dashboard
              </button>
            </form>
          </div>
        )}

        {/* ================= ADMIN DASHBOARD ================= */}
        {view === "admin" && isAdmin && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-stone-900">Admin Dashboard</h2>
                <p className="text-sm text-stone-500 mt-0.5">
                  Review student demand by vote count, moderate, and manage ideas.
                </p>
              </div>
              <button
                onClick={fetchSuggestions}
                className="px-4 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-sm font-medium transition cursor-pointer"
              >
                Refresh Data
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm border-l-4 border-l-stone-700">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Total Ideas
                </p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{totalCount}</p>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm border-l-4 border-l-amber-500">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Pending
                </p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{pendingCount}</p>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm border-l-4 border-l-emerald-600">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Approved
                </p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{approvedCount}</p>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm border-l-4 border-l-rose-600">
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                  Rejected
                </p>
                <p className="text-3xl font-bold text-stone-900 mt-1">{rejectedCount}</p>
              </div>
            </div>

            {/* Search, Filter & Sort Bar */}
            <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Search by name, Student ID, phone, or title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-sm text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="sm:w-40 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
              <select
                value={adminSort}
                onChange={(e) => setAdminSort(e.target.value)}
                className="sm:w-44 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-700 transition"
              >
                <option value="votes">Sort: Most Voted</option>
                <option value="newest">Sort: Newest First</option>
              </select>
            </div>

            {/* Suggestions List */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
                Loading suggestions...
              </div>
            ) : adminFilteredList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
                No matching suggestions found.
              </div>
            ) : (
              <div className="space-y-4">
                {adminFilteredList.map((item) => {
                  const itemId = item.id || item._id;
                  return (
                    <div
                      key={itemId}
                      className="bg-white rounded-2xl border border-stone-200 shadow-sm p-5 sm:p-6 transition hover:border-stone-300"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200">
                              {item.category}
                            </span>
                            <span
                              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                                STATUS_STYLES[item.status] || STATUS_STYLES.Pending
                              }`}
                            >
                              {item.status}
                            </span>
                            {/* Vote Count Badge for Admin */}
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              ▲ {item.votes || 0} Votes
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-stone-900">
                            {item.title}
                          </h3>
                        </div>

                        <span className="text-xs text-stone-400">
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleString()
                            : ""}
                        </span>
                      </div>

                      <p className="text-sm text-stone-600 mt-2.5 leading-relaxed">
                        {item.description}
                      </p>

                      {/* Meta Info & Actions */}
                      <div className="mt-4 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-500">
                          <span>
                            <strong className="text-stone-700">Student:</strong>{" "}
                            {item.studentName}
                          </span>
                          <span>
                            <strong className="text-stone-700">ID:</strong>{" "}
                            {item.studentId}
                          </span>
                          <span>
                            <strong className="text-stone-700">Phone:</strong>{" "}
                            {item.phoneNumber}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleStatusChange(itemId, "Approved")}
                            disabled={item.status === "Approved"}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white transition cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleStatusChange(itemId, "Rejected")}
                            disabled={item.status === "Rejected"}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white transition cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleDelete(itemId)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-white py-5 text-center text-xs text-stone-500">
        LJU&apos;s SuggestionBox &copy; {new Date().getFullYear()} — Student Feedback Portal
      </footer>
    </div>
  );
}