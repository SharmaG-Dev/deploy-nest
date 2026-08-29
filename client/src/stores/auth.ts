import { writable } from 'svelte/store';
import type { User } from '../types/auth';

const storedUser = localStorage.getItem('user');
const initialUser: User | null = storedUser ? JSON.parse(storedUser) : null;
const initialToken = localStorage.getItem('accessToken');

export const userStore = writable<User | null>(initialUser);
export const isAuthenticated = writable<boolean>(!!initialToken);

export const authStore = {
  setUser(user: User) {
    userStore.set(user);
    localStorage.setItem('user', JSON.stringify(user));
  },
  
  setTokens(accessToken: string, refreshToken: string) {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    isAuthenticated.set(true);
  },

  clear() {
    localStorage.clear();
    userStore.set(null);
    isAuthenticated.set(false);
  }
};
