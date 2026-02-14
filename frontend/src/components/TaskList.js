import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../App';
import axios from 'axios';

const TaskList = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [bins, setBins] = useState({});
  const [selectedTask, setSelectedTask] = useState(null);
  const [completionImage, setCompletionImage] = useState(null);
  const [completionPreview, setCompletionPreview] = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);
  
  useEffect(() => {
    loadData();
    getLocation();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);
  
  const loadData = async () => {
    try {
      const [tasksRes, binsRes] = await Promise.all([
        axios.get(`${API}/tasks`),
        axios.get(`${API}/bins`),
      ]);
      
      setTasks(tasksRes.data);
      const binsMap = {};
      binsRes.data.forEach(bin => {
        binsMap[bin.id] = bin;
      });
      setBins(binsMap);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };
  
  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          setError('Please enable location access');
        }
      );
    }
  };
  
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setCompletionImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCompletionPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleCompleteTask = async () => {
    if (!location) {
      setError('Please enable location access');
      return;
    }
    
    if (!completionImage) {
      setError('Please upload a completion photo');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('file', completionImage);
      
      const uploadRes = await axios.post(`${API}/photos/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      await axios.patch(`${API}/tasks/${selectedTask.id}/complete`, {
        lat: location.lat,
        lng: location.lng,
        image_base64: uploadRes.data.image_base64,
      });
      
      setSelectedTask(null);
      setCompletionImage(null);
      setCompletionPreview(null);
      loadData();
      setLoading(false);
    } catch (error) {
      console.error('Error:', error);
      setError(error.response?.data?.detail || 'Failed to complete task');
      setLoading(false);
    }
  };
  
  const pendingTasks = tasks.filter(t => t.status !== 'completed');
  const completedTasks = tasks.filter(t => t.status === 'completed');
  
  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-manrope font-extrabold text-slate-900 tracking-tight">
              Tasks
            </h1>
            <p className="text-slate-600 mt-2">Manage cleaning assignments</p>
          </div>
          <button
            onClick={() => navigate('/')}
            data-testid="back-home-btn"
            className="px-6 py-3 bg-slate-900 text-white rounded-full hover:bg-slate-800 transition-all duration-300 hover:shadow-lg"
          >
            ← Home
          </button>
        </div>
        
        <div className="mb-8">
          <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">
            Pending Tasks ({pendingTasks.length})
          </h2>
          <div className="space-y-4">
            {pendingTasks.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center border border-slate-100">
                <p className="text-slate-600">No pending tasks</p>
              </div>
            ) : (
              pendingTasks.map(task => {
                const bin = bins[task.bin_id];
                return (
                  <div
                    key={task.id}
                    data-testid={`task-${task.id}`}
                    className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            task.priority === 'critical' ? 'bg-red-100 text-red-700' :
                            task.priority === 'high' ? 'bg-orange-100 text-orange-700' :
                            'bg-slate-200 text-slate-700'
                          }`}>
                            {task.priority}
                          </span>
                          <span className="font-manrope font-bold text-slate-900">{task.dept}</span>
                        </div>
                        {bin && (
                          <div className="text-sm text-slate-600 mb-2">
                            Location: {bin.lat.toFixed(6)}, {bin.lng.toFixed(6)}
                          </div>
                        )}
                        <div className="text-xs text-slate-500">
                          Created: {new Date(task.created_at).toLocaleString()}
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedTask(task)}
                        data-testid={`complete-task-${task.id}-btn`}
                        className="px-4 py-2 bg-green-700 text-white rounded-full text-sm font-semibold hover:bg-green-800 transition-colors"
                      >
                        Complete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        
        <div>
          <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">
            Completed Tasks ({completedTasks.length})
          </h2>
          <div className="space-y-4">
            {completedTasks.length === 0 ? (
              <div className="bg-white rounded-xl p-8 text-center border border-slate-100">
                <p className="text-slate-600">No completed tasks yet</p>
              </div>
            ) : (
              completedTasks.slice(0, 10).map(task => {
                const bin = bins[task.bin_id];
                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm opacity-75"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                            completed
                          </span>
                          <span className="font-manrope font-bold text-slate-900">{task.dept}</span>
                        </div>
                        {bin && (
                          <div className="text-sm text-slate-600 mb-2">
                            Location: {bin.lat.toFixed(6)}, {bin.lng.toFixed(6)}
                          </div>
                        )}
                        <div className="text-xs text-slate-500">
                          Completed: {task.completed_at ? new Date(task.completed_at).toLocaleString() : 'N/A'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      
      {selectedTask && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" data-testid="completion-modal">
          <div className="bg-white rounded-xl p-8 max-w-lg w-full slide-in">
            <h2 className="text-2xl font-manrope font-bold text-slate-900 mb-4">
              Complete Task
            </h2>
            <p className="text-slate-600 mb-6">
              Department: <strong>{selectedTask.dept}</strong>
            </p>
            
            <div className="mb-6">
              <label className="block text-slate-700 font-manrope font-semibold mb-2">
                Completion Photo
              </label>
              {completionPreview ? (
                <div className="relative">
                  <img
                    src={completionPreview}
                    alt="Completion"
                    className="w-full rounded-lg"
                    data-testid="completion-preview"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCompletionImage(null);
                      setCompletionPreview(null);
                    }}
                    className="absolute top-2 right-2 bg-red-600 text-white rounded-full p-2 hover:bg-red-700"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current.click()}
                  className="border-2 border-dashed border-slate-300 rounded-lg p-12 text-center cursor-pointer hover:border-slate-400 transition-colors"
                  data-testid="completion-photo-area"
                >
                  <svg className="w-12 h-12 text-slate-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <p className="text-slate-600">Click to capture photo</p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageChange}
                className="hidden"
                data-testid="completion-file-input"
              />
            </div>
            
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg" data-testid="completion-error">
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            )}
            
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setSelectedTask(null);
                  setCompletionImage(null);
                  setCompletionPreview(null);
                  setError(null);
                }}
                data-testid="cancel-completion-btn"
                className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-full font-manrope font-bold hover:bg-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCompleteTask}
                disabled={loading || !completionImage || !location}
                data-testid="confirm-completion-btn"
                className="flex-1 py-3 bg-green-700 text-white rounded-full font-manrope font-bold hover:bg-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Submitting...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskList;