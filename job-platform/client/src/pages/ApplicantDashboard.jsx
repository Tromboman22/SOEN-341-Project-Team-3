import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import NotificationBell from "../components/NotificationBell";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../hooks/useAuth";
import {
    getApiError,
    useApplications,
    useApplyToJob,
    useDeleteResume,
    useJobs,
    useUploadResume,
} from "../hooks/useCareerData";

export default function ApplicantDashboard() {
    const { user, setUser, logout } = useAuth();
    const navigate = useNavigate();

    // resume (optional)
    const [file, setFile] = useState(null);
    const [resumeMsg, setResumeMsg] = useState("");

    // AI suggestions (resume review)
    const [suggestions, setSuggestions] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");

    // AI job matches (separate from resume review)
    const [matches, setMatches] = useState(null);
    const [matchesLoading, setMatchesLoading] = useState(false);
    const [matchesError, setMatchesError] = useState("");
    const [applyingMatchId, setApplyingMatchId] = useState(null);
    const [matchCoverLetter, setMatchCoverLetter] = useState("");

    // jobs
    const [search, setSearch] = useState("");
    const [jobType, setJobType] = useState("");
    const [viewingJob, setViewingJob] = useState(null);
    const [applyingTo, setApplyingTo] = useState(null);
    const [coverLetter, setCoverLetter] = useState("");
    const [jobMsg, setJobMsg] = useState("");

    // Application Tracking
    const [applications, setApplications] = useState([]);
    const [applicationsLoading, setApplicationsLoading] = useState(true);
    const [applicationsError, setApplicationsError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const loadJobs = async (q = "", type = "") => {
        setJobsLoading(true);
        setViewingJob(null);
        setJobMsg("");
        try {
            const params = {};
            if (q.trim()) params.search = q.trim();
            if (type) params.type = type;
            const res = await api.get("/jobs", { params });
            setJobs(res.data.jobs);
        } catch (err) {
            setJobs([]);
            setJobMsg(err.response?.data?.message || "Could not load jobs");
        } finally {
            setJobsLoading(false);
        }
    };

    const loadApplications = async () => {
        setApplicationsLoading(true);
        setApplicationsError("");

        try {
            const res = await api.get("/applications/my");
            setApplications(res.data.applications);
        } catch (err) {
            setApplicationsError(
                err.response?.data?.message || "Could not load applications"
            );
        } finally {
            setApplicationsLoading(false);
        }
    };

    useEffect(() => {
        loadJobs();
        loadApplications();
    }, []);

    const onUpload = async (e) => {
        e.preventDefault();
        if (!file) return;
        setResumeMsg("");
        const formData = new FormData();
        formData.append("resume", file);
        try {
            const res = await api.post("/resume", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setUser({ ...user, resume: res.data.resume });
            setResumeMsg("Resume uploaded ✅");
            setFile(null);
            // Clear stale suggestions & matches from the previous resume
            setSuggestions(null);
            setAiError("");
            setMatches(null);
            setMatchesError("");
        } catch (err) {
            setResumeMsg(err.response?.data?.message || "Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const onViewResume = async () => {
        try {
            const res = await api.get("/resume", { responseType: "blob" });
            window.open(URL.createObjectURL(res.data), "_blank");
        } catch {
            setResumeMsg("Could not open resume");
        }
    };

    const onDeleteResume = async () => {
        if (!window.confirm("Delete your resume? This cannot be undone.")) return;
        setResumeMsg("");
        try {
            await api.delete("/resume");
            setUser({ ...user, resume: null });
            setFile(null);
            setResumeMsg("Resume deleted");
            setSuggestions(null);
            setAiError("");
            setMatches(null);
            setMatchesError("");
        } catch (err) {
            setResumeMsg(err.response?.data?.message || "Delete failed");
        } finally {
            setDeleting(false);
        }
    };

    const onGetSuggestions = async () => {
        setAiLoading(true);
        setAiError("");
        setSuggestions(null); // Clear previous results immediately

        try {
            // Increase timeout to 90 seconds (90000 ms) for AI processing
            const res = await api.get("/resume/suggestions", { timeout: 90000 });
            setSuggestions(res.data.suggestions);
        } catch (err) {
            console.error("AI Error:", err);
            setAiError(
                err.response?.data?.message ||
                err.message ||
                "Could not get suggestions. Check the server console."
            );
        } finally {
            setAiLoading(false);
        }
    };

    const onGetJobMatches = async () => {
        setMatchesLoading(true);
        setMatchesError("");
        setMatches(null);
        try {
            const res = await api.get("/resume/job-matches", { timeout: 90000 });
            setMatches(res.data);
        } catch (err) {
            console.error("Job match error:", err);
            setMatchesError(
                err.response?.data?.message ||
                err.message ||
                "Could not get job matches. Check the server console."
            );
        } finally {
            setMatchesLoading(false);
        }
    };

    const onApplyFromMatch = async (jobId) => {
        setJobMsg("");
        try {
            await api.post(`/jobs/${jobId}/apply`, { coverLetter: matchCoverLetter });
            await loadApplications();
            setJobMsg("Application sent ✅");
            setApplyingMatchId(null);
            setMatchCoverLetter("");
            onGetJobMatches(); // refresh so applied job disappears
        } catch (err) {
            setJobMsg(err.response?.data?.message || "Could not apply");
        }
    };

    const onApply = async (jobId) => {
        setJobMsg("");
        applyMutation.mutate(
            { jobId, coverLetter },
            {
                onSuccess: () => {
                    applicationsQuery.refetch();
                    setJobMsg("Application sent ✅");
                    setApplyingTo(null);
                    setCoverLetter("");
                },
                onError: (err) =>
                    setJobMsg(getApiError(err, "Could not apply")),
            }
        );
    };

    const onLogout = () => {
        logout();
        navigate("/login");
    };

    const scoreColor = (score) => {
        if (score >= 70) return "bg-green-100 text-green-700";
        if (score >= 50) return "bg-yellow-100 text-yellow-700";
        return "bg-red-100 text-red-700";
    };

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-3xl mx-auto space-y-6">
                <header className="flex justify-between items-center gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold">Hi, {user?.name} 👋</h1>
                        {user?.headline ? (
                            <p className="text-sm text-gray-500 truncate">
                                {[user.headline, user.location].filter(Boolean).join(" · ")}
                            </p>
                        ) : (
                            <p className="text-sm text-gray-500">
                                Add a headline and skills so recruiters know what you do.
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                        <NotificationBell />
                        <button
                            onClick={() => navigate("/analytics")}
                            className="text-sm text-blue-600 hover:underline"
                        >
                            Analytics
                        </button>
                        <button
                            onClick={() => navigate("/profile")}
                            className="text-sm text-blue-600 hover:underline"
                        >
                            Edit profile
                        </button>
                        <button
                            onClick={onLogout}
                            className="text-sm text-red-600 hover:underline"
                        >
                            Logout
                        </button>
                    </div>
                </header>

                {/* Resume: optional */}
                <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 className="font-semibold mb-1">
                        Your resume{" "}
                        <span className="text-xs font-normal text-gray-400">(optional)</span>
                    </h2>
                    <p className="text-xs text-gray-500 mb-3">
                        You can browse and apply to jobs without one. Adding a PDF lets
                        recruiters see it.
                    </p>

                    {user?.resume ? (
                        <div className="bg-green-50 border border-green-200 p-3 rounded mb-3 flex flex-wrap items-center gap-3 text-sm">
                            <span className="flex-1 min-w-0 truncate">
                                📄 {user.resume.originalName}{" "}
                                <span className="text-gray-500">
                                    ({(user.resume.size / 1024).toFixed(1)} KB)
                                </span>
                            </span>

                            <button
                                type="button"
                                onClick={onViewResume}
                                className="px-3 py-1.5 rounded-md border border-blue-600 text-blue-600 text-sm font-medium hover:bg-blue-50"
                            >
                                View
                            </button>

                            <button
                                type="button"
                                onClick={onDeleteResume}
                                disabled={deleteResumeMutation.isPending}
                                className="px-3 py-1.5 rounded-md bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {deleteResumeMutation.isPending ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    ) : (
                        <p className="text-sm text-gray-500 mb-3">No resume uploaded yet.</p>
                    )}

                    <form onSubmit={onUpload} className="flex flex-wrap gap-3 items-center">
                        <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => setFile(e.target.files[0])}
                            className="text-sm border p-2 rounded flex-1 min-w-0"
                        />
                        <button
                            disabled={!file || uploadResumeMutation.isPending}
                            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 disabled:opacity-50"
                        >
                            {uploadResumeMutation.isPending
                                ? "Uploading..."
                                : user?.resume
                                    ? "Replace"
                                    : "Upload PDF"}
                        </button>
                    </form>

                    {resumeMsg && <p className="mt-3 text-sm">{resumeMsg}</p>}

                    {/* AI Resume Review */}
                    {user?.resume && (
                        <div className="mt-5 border-t border-gray-100 pt-4">
                            <div className="flex items-center gap-3 flex-wrap">
                                <button
                                    type="button"
                                    onClick={onGetSuggestions}
                                    disabled={aiLoading}
                                    className="bg-purple-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {aiLoading ? "Analyzing…" : "✨ Get AI suggestions"}
                                </button>
                                <span className="text-xs text-gray-500">
                                    Review your resume against general best practices.
                                </span>
                            </div>

                            {aiError && (
                                <p className="mt-3 text-sm text-red-600 bg-red-50 p-2 rounded border border-red-200">
                                    {aiError}
                                </p>
                            )}

                            {suggestions && (
                                <div className="mt-4 space-y-4 text-sm">
                                    {/* Score */}
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold">Overall score</span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${scoreColor(
                                                suggestions.overall_score
                                            )}`}
                                        >
                                            {suggestions.overall_score}/100
                                        </span>
                                    </div>

                                    {/* Strengths */}
                                    {Array.isArray(suggestions.strengths) &&
                                        suggestions.strengths.length > 0 && (
                                            <div>
                                                <h4 className="font-semibold text-green-700 mb-1">
                                                    ✅ Strengths
                                                </h4>
                                                <ul className="list-disc pl-5 space-y-0.5">
                                                    {suggestions.strengths.map((s, i) => (
                                                        <li key={i}>{s}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                    {/* Improvements */}
                                    {Array.isArray(suggestions.improvements) &&
                                        suggestions.improvements.length > 0 && (
                                            <div>
                                                <h4 className="font-semibold text-orange-700 mb-1">
                                                    🔧 Improvements
                                                </h4>
                                                <ul className="list-disc pl-5 space-y-0.5">
                                                    {suggestions.improvements.map((s, i) => (
                                                        <li key={i}>{s}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                    {/* Missing keywords */}
                                    {Array.isArray(suggestions.missing_keywords) &&
                                        suggestions.missing_keywords.length > 0 && (
                                            <div>
                                                <h4 className="font-semibold text-blue-700 mb-1">
                                                    🔍 Missing keywords
                                                </h4>
                                                <div className="flex flex-wrap gap-1">
                                                    {suggestions.missing_keywords.map((k, i) => (
                                                        <span
                                                            key={i}
                                                            className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs"
                                                        >
                                                            {k}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                    {/* Rewrite example */}
                                    {suggestions.rewrite_example?.original &&
                                        suggestions.rewrite_example?.improved && (
                                            <div>
                                                <h4 className="font-semibold text-purple-700 mb-1">
                                                    ✍️ Rewrite example
                                                </h4>
                                                <p className="text-red-600 line-through">
                                                    {suggestions.rewrite_example.original}
                                                </p>
                                                <p className="text-green-700">
                                                    {suggestions.rewrite_example.improved}
                                                </p>
                                            </div>
                                        )}
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* AI Job Matches */}
                {user?.resume && (
                    <section className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                            <h2 className="font-semibold">🎯 AI job matches</h2>
                            <button
                                type="button"
                                onClick={onGetJobMatches}
                                disabled={matchesLoading}
                                className="bg-purple-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {matchesLoading ? "Matching…" : "Find jobs for me"}
                            </button>
                            <span className="text-xs text-gray-500">
                                We compare your resume to open jobs and rank the best fits.
                            </span>
                        </div>

                        {matchesError && (
                            <p className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded border border-red-200">
                                {matchesError}
                            </p>
                        )}

                        {matches?.profileSummary && (
                            <p className="mt-3 text-sm italic text-gray-600">
                                {matches.profileSummary}
                            </p>
                        )}

                        {matches && matches.matches?.length === 0 && !matchesLoading && (
                            <p className="mt-3 text-sm text-gray-500">
                                No open jobs to match right now.
                            </p>
                        )}

                        {matches?.matches?.length > 0 && (
                            <ul className="mt-4 space-y-4">
                                {matches.matches.map(
                                    ({ job, score, matchedSkills, missingSkills, reason }) => (
                                        <li key={job._id} className="border rounded-lg p-4">
                                            <div className="flex justify-between gap-3">
                                                <div className="min-w-0">
                                                    <h3 className="font-semibold">{job.title}</h3>
                                                    <p className="text-xs text-gray-500">
                                                        {[
                                                            job.company,
                                                            job.location || (job.remote && "Remote"),
                                                            job.type,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" · ")}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-bold ${scoreColor(
                                                        score
                                                    )}`}
                                                >
                                                    {score}% match
                                                </span>
                                            </div>

                                            {reason && <p className="mt-2 text-sm">{reason}</p>}

                                            {matchedSkills?.length > 0 && (
                                                <div className="mt-2 flex flex-wrap gap-1 text-xs">
                                                    {matchedSkills.map((s, i) => (
                                                        <span
                                                            key={i}
                                                            className="bg-green-50 text-green-700 px-2 py-0.5 rounded"
                                                        >
                                                            ✓ {s}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            {missingSkills?.length > 0 && (
                                                <div className="mt-1 flex flex-wrap gap-1 text-xs">
                                                    {missingSkills.map((s, i) => (
                                                        <span
                                                            key={i}
                                                            className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded"
                                                        >
                                                            ⚠ {s}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            <div className="mt-3">
                                                {applyingMatchId === job._id ? (
                                                    <div className="space-y-2">
                                                        <textarea
                                                            value={matchCoverLetter}
                                                            onChange={(e) =>
                                                                setMatchCoverLetter(e.target.value)
                                                            }
                                                            placeholder="Cover letter (optional)"
                                                            rows={3}
                                                            className="w-full border p-2 rounded text-sm"
                                                        />
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() =>
                                                                    onApplyFromMatch(job._id)
                                                                }
                                                                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
                                                            >
                                                                Send application
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setApplyingMatchId(null);
                                                                    setMatchCoverLetter("");
                                                                }}
                                                                className="px-4 py-2 rounded text-sm border"
                                                            >
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => {
                                                            setApplyingMatchId(job._id);
                                                            setMatchCoverLetter("");
                                                        }}
                                                        className="text-sm text-blue-600 hover:underline"
                                                    >
                                                        Apply
                                                    </button>
                                                )}
                                            </div>
                                        </li>
                                    )
                                )}
                            </ul>
                        )}
                    </section>
                )}

                {/* Jobs */}
                <section className="bg-white rounded-xl shadow-sm border border-gray-100">
                    <form
                        className="p-4 border-b border-gray-100 space-y-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            loadJobs(search, jobType);
                        }}
                    >
                        <div className="flex gap-2">
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search title, company, location, keywords"
                                aria-label="Search jobs"
                                className="min-w-0 flex-1 border p-2 rounded text-sm"
                            />
                            <button type="submit" disabled={jobsLoading}
                                className="bg-gray-900 text-white px-4 rounded text-sm disabled:opacity-50">
                                Search
                            </button>
                        </div>
                        <div className="flex items-center gap-3">
                            <select
                                aria-label="Job category"
                                value={jobType}
                                disabled={jobsLoading}
                                onChange={(e) => {
                                    setJobType(e.target.value);
                                    loadJobs(search, e.target.value);
                                }}
                                className="border p-2 rounded text-sm"
                            >
                                <option value="">All categories</option>
                                <option value="full-time">Full-time</option>
                                <option value="part-time">Part-time</option>
                                <option value="internship">Internship</option>
                                <option value="contract">Contract</option>
                            </select>
                            <button type="button" disabled={jobsLoading}
                                onClick={() => {
                                    setSearch("");
                                    setJobType("");
                                    loadJobs();
                                }}
                                className="text-sm text-blue-600 hover:underline">
                                Clear filters
                            </button>
                        </div>
                    </form>

                    {jobMsg && <p className="px-4 pt-3 text-sm">{jobMsg}</p>}

                    {jobsLoading ? (
                        <p className="p-6 text-sm text-gray-500">Loading...</p>
                    ) : jobs.length === 0 ? (
                        <p className="p-6 text-sm text-gray-500">No open jobs found.</p>
                    ) : (
                        <ul className="divide-y divide-gray-100">
                            {jobs.map((job) => (
                                <li key={job._id} className="p-4">
                                    <div className="flex justify-between gap-3">
                                        <div className="min-w-0">
                                            <h3 className="font-semibold">{job.title}</h3>
                                            <p className="text-xs text-gray-500">
                                                {[
                                                    job.company,
                                                    job.location,
                                                    job.remote && "Remote",
                                                    job.type,
                                                    job.resumeRequired !== false && "CV required",
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </p>
                                        </div>
                                        <div className="flex items-start gap-3">
                                        <button
                                            type="button"
                                            aria-expanded={viewingJob === job._id}
                                            onClick={() => setViewingJob(viewingJob === job._id ? null : job._id)}
                                            className="text-sm text-blue-600 hover:underline whitespace-nowrap"
                                        >
                                            {viewingJob === job._id ? "Hide" : "View"}
                                        </button>
                                        <button
                                            onClick={() => {
                                                setApplyingTo(applyingTo === job._id ? null : job._id);
                                                setCoverLetter("");
                                                setJobMsg("");
                                            }}
                                            className="text-sm text-blue-600 hover:underline whitespace-nowrap"
                                        >
                                            {applyingTo === job._id ? "Cancel" : "Apply"}
                                        </button>
                                        </div>
                                    </div>

                                    {/* The listings already contain the full job information. */}
                                    {viewingJob === job._id && (
                                        <div className="mt-3 p-4 bg-gray-50 rounded-lg text-sm space-y-3">
                                            <div>
                                                <h4 className="font-semibold">Job description</h4>
                                                <p className="whitespace-pre-wrap break-words">{job.description || "Not specified"}</p>
                                            </div>
                                            <div>
                                                <h4 className="font-semibold">Requirements</h4>
                                                {job.requirements?.length ? (
                                                    <ul className="list-disc pl-5">
                                                        {job.requirements.map((requirement, index) => (
                                                            <li key={index}>{requirement}</li>
                                                        ))}
                                                    </ul>
                                                ) : <p>Not specified</p>}
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <p><strong>Salary:</strong>{" "}
                                                    {job.salaryMin != null && job.salaryMax != null
                                                        ? `${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}`
                                                        : job.salaryMin != null ? `From ${job.salaryMin.toLocaleString()}`
                                                        : job.salaryMax != null ? `Up to ${job.salaryMax.toLocaleString()}`
                                                        : "Not specified"}
                                                </p>
                                                <p><strong>Positions:</strong> {job.positions ?? 1}</p>
                                                <p><strong>Deadline:</strong> {job.deadline ? new Date(job.deadline).toLocaleDateString() : "Not specified"}</p>
                                                <p><strong>Job type:</strong> {job.type}</p>
                                                <p><strong>Resume:</strong> {job.resumeRequired !== false ? "Required" : "Optional"}</p>
                                            </div>
                                        </div>
                                    )}

                                    {applyingTo === job._id && (
                                        <div className="mt-3 space-y-2">
                                            <textarea
                                                value={coverLetter}
                                                onChange={(e) => setCoverLetter(e.target.value)}
                                                placeholder="Cover letter (optional)"
                                                rows={3}
                                                className="w-full border p-2 rounded text-sm"
                                            />
                                            <button
                                                onClick={() => onApply(job._id)}
                                                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700"
                                            >
                                                Send application
                                            </button>
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* Application Tracking */}
                <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold">My Applications</h2>

                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate("/analytics")}
                                className="text-sm text-blue-600 hover:underline"
                            >
                                View analytics
                            </button>
                            <button
                                onClick={() => applicationsQuery.refetch()}
                                className="text-sm text-blue-600 hover:underline"
                            >
                                Refresh
                            </button>
                        </div>
                    </div>

                    {applicationsError && (
                        <p className="text-red-600 text-sm mb-3">{applicationsError}</p>
                    )}

                    {applicationsLoading ? (
                        <p className="text-gray-500">Loading applications...</p>
                    ) : applications.length === 0 ? (
                        <p className="text-gray-500">
                            You have not submitted any applications yet.
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {applications.map((application) => (
                                <div key={application._id} className="border rounded-lg p-4">
                                    <h3 className="font-semibold text-lg">
                                        {application.job?.title || "Job unavailable"}
                                    </h3>

                                    <p className="text-sm text-gray-500">
                                        {application.job?.company || "Unknown company"}
                                    </p>

                                    <p className="text-sm mt-2">
                                        Applied on:{" "}
                                        {new Date(application.createdAt).toLocaleDateString()}
                                    </p>

                                    <div className="mt-3">
                                        <StatusBadge status={application.status} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}