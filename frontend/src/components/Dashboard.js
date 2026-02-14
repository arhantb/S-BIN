import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { API } from '../App';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: null,
  iconUrl: null,
  shadowUrl: null,
});

const createCustomIcon = (fillLevel) => {
  let color = '#15803d';
  if (fillLevel > 75) color = '#dc2626';
  else if (fillLevel > 50) color = '#f97316';
  
  return L.divIcon({
    className: 'custom-marker',
    html: `<div class="marker-pin" style="background-color: ${color}; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.2);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [bins, setBins] = useState([]);
  const [readings, setReadings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedDept, setSelectedDept] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedBin, setSelectedBin] = useState(null);
  
  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [selectedDept]);
  
  const loadData = async () => {
    try {
      const deptParam = selectedDept !== 'all' ? `?dept=${selectedDept}` : '';
      const [binsRes, tasksRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/bins${deptParam}`),
        axios.get(`${API}/tasks${deptParam}`),
        axios.get(`${API}/analytics/overview`),
      ]);
      
      setBins(binsRes.data);
      setTasks(tasksRes.data);
      setAnalytics(analyticsRes.data);
      setReadings(analyticsRes.data.latest_readings || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      setLoading(false);
    }
  };
  
  const getBinFillLevel = (binId) => {
    const latestReading = readings.find(r => r.bin_id === binId);
    return latestReading ? latestReading.fill_percent : 0;
  };
  
  const departments = ['all', ...new Set(bins.map(b => b.dept))];
  
  const deptTasksData = analytics?.dept_tasks || [];
  const deptResponseData = analytics?.dept_response_times || [];
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-slate-200 border-t-slate-900 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-manrope font-extrabold text-slate-900 tracking-tight">
              Dashboard
            </h1>
            <p className="text-slate-600 mt-2">Real-time campus waste monitoring</p>
          </div>
          <button
            onClick={() => navigate('/')}
            data-testid="back-home-btn"
            className="px-6 py-3 bg-slate-900 text-white rounded-full hover:bg-slate-800 transition-all duration-300 hover:shadow-lg"
          >
            ← Home
          </button>
        </div>
        
        <div className="mb-6">
          <div className="flex gap-2 flex-wrap">
            {departments.map(dept => (
              <button
                key={dept}
                data-testid={`filter-${dept}-btn`}
                onClick={() => setSelectedDept(dept)}
                className={`px-4 py-2 rounded-full text-sm font-dm-sans transition-all duration-300 ${
                  selectedDept === dept
                    ? 'bg-slate-900 text-white shadow-lg'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {dept === 'all' ? 'All Departments' : dept}
              </button>
            ))}
          </div>
        </div>
        
        <div className="grid md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="stat-total-bins">
            <div className="text-slate-600 text-sm font-manrope font-semibold uppercase tracking-wide mb-2">
              Total Bins
            </div>
            <div className="text-3xl font-manrope font-extrabold text-slate-900">
              {bins.length}
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="stat-active-tasks">
            <div className="text-slate-600 text-sm font-manrope font-semibold uppercase tracking-wide mb-2">
              Active Tasks
            </div>
            <div className="text-3xl font-manrope font-extrabold text-orange-500">
              {tasks.filter(t => t.status !== 'completed').length}
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="stat-critical-bins">
            <div className="text-slate-600 text-sm font-manrope font-semibold uppercase tracking-wide mb-2">
              Critical Bins
            </div>
            <div className="text-3xl font-manrope font-extrabold text-red-600">
              {bins.filter(b => getBinFillLevel(b.id) > 75).length}
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="stat-completed-tasks">
            <div className="text-slate-600 text-sm font-manrope font-semibold uppercase tracking-wide mb-2">
              Completed
            </div>
            <div className="text-3xl font-manrope font-extrabold text-green-700">
              {tasks.filter(t => t.status === 'completed').length}
            </div>
          </div>
        </div>
        
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="map-container">
            <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">Campus Map</h2>
            <div style={{ height: '400px' }}>
              {bins.length > 0 && (
                <MapContainer
                  center={[bins[0].lat, bins[0].lng]}
                  zoom={16}
                  style={{ height: '100%', width: '100%', borderRadius: '12px' }}
                >
                  <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  />
                  {bins.map(bin => {
                    const fillLevel = getBinFillLevel(bin.id);
                    return (
                      <Marker
                        key={bin.id}
                        position={[bin.lat, bin.lng]}
                        icon={createCustomIcon(fillLevel)}
                        eventHandlers={{
                          click: () => setSelectedBin(bin),
                        }}
                      >
                        <Popup>
                          <div className="p-2">
                            <div className="font-manrope font-bold text-slate-900">{bin.dept}</div>
                            <div className="text-sm text-slate-600 mt-1">
                              Fill: {fillLevel.toFixed(1)}%
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Capacity: {bin.capacity}L
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
                </MapContainer>
              )}
            </div>
          </div>
          
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="chart-dept-tasks">
            <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">Tasks by Department</h2>
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={deptTasksData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dept" stroke="#64748b" style={{ fontSize: '12px' }} />
                <YAxis stroke="#64748b" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Bar dataKey="total" fill="#f97316" radius={[8, 8, 0, 0]} />
                <Bar dataKey="completed" fill="#15803d" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="chart-response-time">
            <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">Avg Response Time (hours)</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={deptResponseData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dept" stroke="#64748b" style={{ fontSize: '12px' }} />
                <YAxis stroke="#64748b" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Bar dataKey="avg_hours" fill="#0f172a" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          
          <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm" data-testid="recent-activity">
            <h2 className="text-xl font-manrope font-bold text-slate-900 mb-4">Recent Activity</h2>
            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {tasks.slice(0, 10).map(task => (
                <div key={task.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <div className="font-dm-sans text-sm font-semibold text-slate-900">{task.dept}</div>
                    <div className="text-xs text-slate-600">
                      {new Date(task.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    task.status === 'completed' ? 'bg-green-100 text-green-700' :
                    task.status === 'in_progress' ? 'bg-orange-100 text-orange-700' :
                    'bg-slate-200 text-slate-700'
                  }`}>
                    {task.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;