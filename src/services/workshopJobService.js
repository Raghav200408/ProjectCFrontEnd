import { apiRequest } from "./apiClient.js";

export const getJobBoard = (size = 10) => apiRequest(`/api/workshopJobs/board?${new URLSearchParams({ size })}`);
export const getWorkshopJob = (id) => apiRequest(`/api/workshopJobs/${id}`);
export const getWorkshopJobEvents = (id, page = 0) => apiRequest(`/api/workshopJobs/${id}/events?page=${page}&size=20`);
export const getEligibleBookings = (search, page) => apiRequest(`/api/workshopJobs/eligibleBookings?${new URLSearchParams({ search, page, size: 10 })}`);
export const createWorkshopJob = (body) => apiRequest("/api/workshopJobs", { method: "POST", body });
export const getStageJobs = (stage, page, size = 10) => apiRequest(`/api/workshopJobs?${new URLSearchParams({ stage, page, size })}`);
