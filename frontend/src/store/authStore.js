import { create } from 'zustand';
import api from '../services/api';

const loadFromStorage = () => {
  try {
    const stored = localStorage.getItem('auth-storage');
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Error loading auth from storage:', e);
  }
  return { isAuthenticated: false, token: null, user: null };
};

const saveToStorage = (state) => {
  try {
    localStorage.setItem('auth-storage', JSON.stringify(state));
  } catch (e) {
    console.error('Error saving auth to storage:', e);
  }
};

const initialState = loadFromStorage();

export const useAuthStore = create((set) => ({
  ...initialState,

  login: (token, user) => {
    const newState = { isAuthenticated: true, token, user };
    set(newState);
    saveToStorage(newState);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  },

  logout: () => {
    const newState = { isAuthenticated: false, token: null, user: null };
    set(newState);
    saveToStorage(newState);
    delete api.defaults.headers.common['Authorization'];
  },

  updateUser: (user) => {
    const currentState = useAuthStore.getState();
    const newState = { ...currentState, user };
    set(newState);
    saveToStorage(newState);
  },
}));

// Initialize API token on load
if (initialState.token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${initialState.token}`;
}
