import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import '@/App.css';
import Dashboard from './components/Dashboard';
import PhotoUpload from './components/PhotoUpload';
import TaskList from './components/TaskList';
import BinManagement from './components/BinManagement';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const Home = () => {
  const navigate = useNavigate();
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-4xl w-full px-6">
        <div className="text-center mb-12">
          <h1 className="text-6xl font-manrope font-extrabold text-slate-900 tracking-tight mb-4">
            Clean Campus
          </h1>
          <p className="text-lg text-slate-600 font-dm-sans">
            Smart Waste Management for Modern Universities
          </p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-6">
          <button
            onClick={() => navigate('/dashboard')}
            data-testid="nav-dashboard-btn"
            className="bg-white border border-slate-200 rounded-xl p-8 hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
          >
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4 mx-auto">
              <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="font-manrope font-bold text-slate-900 text-lg mb-2">Dashboard</h3>
            <p className="text-sm text-slate-600">View analytics and map</p>
          </button>
          
          <button
            onClick={() => navigate('/upload')}
            data-testid="nav-upload-btn"
            className="bg-slate-900 rounded-xl p-8 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 text-white"
          >
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mb-4 mx-auto">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h3 className="font-manrope font-bold text-lg mb-2">Report Bin</h3>
            <p className="text-sm opacity-90">Upload photo with GPS</p>
          </button>
          
          <button
            onClick={() => navigate('/tasks')}
            data-testid="nav-tasks-btn"
            className="bg-white border border-slate-200 rounded-xl p-8 hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
          >
            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mb-4 mx-auto">
              <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="font-manrope font-bold text-slate-900 text-lg mb-2">Tasks</h3>
            <p className="text-sm text-slate-600">Manage cleaning tasks</p>
          </button>
        </div>
        
        <div className="mt-12 text-center">
          <button
            onClick={() => navigate('/bins')}
            data-testid="nav-bins-btn"
            className="text-slate-600 hover:text-slate-900 font-dm-sans text-sm transition-colors"
          >
            Manage Bins →
          </button>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/upload" element={<PhotoUpload />} />
          <Route path="/tasks" element={<TaskList />} />
          <Route path="/bins" element={<BinManagement />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;