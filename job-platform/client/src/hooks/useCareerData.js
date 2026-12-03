import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../api/axios";

export const careerKeys = {
  all: ["career"],
  profile: () => ["career", "profile"],
  jobs: (search = "", type = "") => ["career", "jobs", search, type],
  applications: () => ["career", "applications"],
  analytics: (period) => ["career", "analytics", period],
  notifications: () => ["career", "notifications"],
  recruiterJobs: () => ["career", "recruiter", "jobs"],
  recruiterStats: () => ["career", "recruiter", "stats"],
  recruiterApplications: (jobId) => ["career", "recruiter", "jobs", jobId, "applications"],
};

export const getApiError = (error, fallback) =>
  error?.response?.data?.message || fallback;

export function useProfile() {
  return useQuery({
    queryKey: careerKeys.profile(),
    queryFn: async () => (await api.get("/profile")).data.profile,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form) => (await api.put("/profile", form)).data.profile,
    onSuccess: (profile) =>
      queryClient.setQueryData(careerKeys.profile(), profile),
  });
}

export function useJobs({ search = "", type = "" } = {}) {
  return useQuery({
    queryKey: careerKeys.jobs(search, type),
    queryFn: async () => {
      const params = {};
      if (search) params.search = search;
      if (type) params.type = type;
      return (await api.get("/jobs", { params })).data.jobs;
    },
  });
}

export function useApplications() {
  return useQuery({
    queryKey: careerKeys.applications(),
    queryFn: async () =>
      (await api.get("/applications/my")).data.applications,
  });
}

export function useAnalytics(period) {
  const timeZone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  })();

  return useQuery({
    queryKey: careerKeys.analytics(period),
    queryFn: async () =>
      (
        await api.get("/applications/my/analytics", {
          params: { interval: period, tz: timeZone },
        })
      ).data,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: careerKeys.notifications(),
    queryFn: async () => (await api.get("/notifications")).data,
    refetchInterval: 30000,
  });
}

export function useNotificationMutations() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: careerKeys.notifications() });

  return {
    markRead: useMutation({
      mutationFn: (id) => api.patch(`/notifications/${id}/read`),
      onSuccess: refresh,
    }),
    markAllRead: useMutation({
      mutationFn: () => api.patch("/notifications/read-all"),
      onSuccess: refresh,
    }),
  };
}

export function useRecruiterJobs() {
  return useQuery({
    queryKey: careerKeys.recruiterJobs(),
    queryFn: async () => (await api.get("/recruiter/jobs")).data.jobs,
  });
}

export function useRecruiterStats() {
  return useQuery({
    queryKey: careerKeys.recruiterStats(),
    queryFn: async () => (await api.get("/recruiter/stats")).data,
  });
}

export function useRecruiterJobMutations() {
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: careerKeys.recruiterJobs() });
    queryClient.invalidateQueries({ queryKey: careerKeys.recruiterStats() });
  };

  return {
    create: useMutation({
      mutationFn: (data) => api.post("/recruiter/jobs", data),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, data }) => api.put(`/recruiter/jobs/${id}`, data),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id) => api.delete(`/recruiter/jobs/${id}`),
      onSuccess: refresh,
    }),
  };
}

export function useRecruiterApplications(jobId) {
  return useQuery({
    queryKey: careerKeys.recruiterApplications(jobId),
    queryFn: async () =>
      (await api.get(`/recruiter/jobs/${jobId}/applications`)).data.applications,
    enabled: Boolean(jobId),
  });
}

export function useUpdateRecruiterApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) =>
      api.patch(`/recruiter/applications/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["career", "recruiter"] });
    },
  });
}

export function useApplyToJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, coverLetter }) =>
      api.post(`/jobs/${jobId}/apply`, { coverLetter }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: careerKeys.applications() }),
  });
}

export function useUploadResume() {
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("resume", file);
      return (await api.post("/resume", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })).data.resume;
    },
  });
}

export function useDeleteResume() {
  return useMutation({
    mutationFn: () => api.delete("/resume"),
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: (form) => api.post("/auth/login", form),
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (form) => api.post("/auth/register", form),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email) => api.post("/auth/forgot-password", { email }),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ token, password }) =>
      api.post("/auth/reset-password", { token, password }),
  });
}
