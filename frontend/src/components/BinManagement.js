import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../App';
import axios from 'axios';

const BinManagement = () => {
  const navigate = useNavigate();
  const [bins, setBins] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    dept: '',
    lat: '',
    lng: '',
    capacity: '',
  });
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    loadBins();
  }, []);
  
  const loadBins = async () => {
    try {
      const res = await axios.get(`${API}/bins`);
      setBins(res.data);
    } catch (error) {
      console.error('Error loading bins:', error);
    }
  };
  
  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const loc = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setLocation(loc);
          setFormData(prev => ({
            ...prev,
            lat: loc.lat.toFixed(6),
            lng: loc.lng.toFixed(6),
          }));
        },
        (error) => {
          console.error('Error getting location:', error);
        }
      );
    }
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      await axios.post(`${API}/bins`, {
        dept: formData.dept,
        lat: parseFloat(formData.lat),
        lng: parseFloat(formData.lng),
        capacity: parseInt(formData.capacity),
      });
      
      setShowForm(false);
      setFormData({ dept: '', lat: '', lng: '', capacity: '' });
      loadBins();
      setLoading(false);
    } catch (error) {
      console.error('Error creating bin:', error);
      setLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-manrope font-extrabold text-slate-900 tracking-tight">
              Bins
            </h1>
            <p className="text-slate-600 mt-2">Manage waste bin locations</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowForm(true)}
              data-testid="add-bin-btn"
              className="px-6 py-3 bg-green-700 text-white rounded-full hover:bg-green-800 transition-all duration-300 hover:shadow-lg"
            >
              + Add Bin
            </button>
            <button
              onClick={() => navigate('/')}
              data-testid="back-home-btn"
              className="px-6 py-3 bg-slate-900 text-white rounded-full hover:bg-slate-800 transition-all duration-300 hover:shadow-lg"
            >
              ← Home
            </button>
          </div>
        </div>
        
        <div className="grid md:grid-cols-2 gap-6">
          {bins.map(bin => (
            <div
              key={bin.id}
              data-testid={`bin-${bin.id}`}
              className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-manrope font-bold text-slate-900 text-lg">{bin.dept}</h3>
                  <p className="text-sm text-slate-600 mt-1">Capacity: {bin.capacity}L</p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </div>
              </div>
              <div className="text-xs text-slate-500 font-jetbrains space-y-1">
                <div>Lat: {bin.lat.toFixed(6)}</div>
                <div>Lng: {bin.lng.toFixed(6)}</div>
                <div>Created: {new Date(bin.created_at).toLocaleDateString()}</div>
              </div>
            </div>
          ))}
        </div>
        
        {bins.length === 0 && (
          <div className="bg-white rounded-xl p-12 text-center border border-slate-100">
            <p className="text-slate-600">No bins registered yet. Add your first bin!</p>
          </div>
        )}
      </div>
      
      {showForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" data-testid="add-bin-modal">
          <div className="bg-white rounded-xl p-8 max-w-lg w-full slide-in">
            <h2 className="text-2xl font-manrope font-bold text-slate-900 mb-6">
              Add New Bin
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-slate-700 font-manrope font-semibold mb-2">
                  Department
                </label>
                <input
                  type="text"
                  data-testid="bin-dept-input"
                  value={formData.dept}
                  onChange={(e) => setFormData({...formData, dept: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border-transparent focus:border-slate-300 focus:bg-white rounded-lg transition-colors"
                  placeholder="e.g., Computer Science"
                  required
                />
              </div>
              
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-slate-700 font-manrope font-semibold">
                    GPS Coordinates
                  </label>
                  <button
                    type="button"
                    onClick={getLocation}
                    data-testid="get-location-btn"
                    className="text-sm text-green-700 hover:text-green-800 font-semibold"
                  >
                    Use Current Location
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="any"
                    data-testid="bin-lat-input"
                    value={formData.lat}
                    onChange={(e) => setFormData({...formData, lat: e.target.value})}
                    className="px-4 py-3 bg-slate-50 border-transparent focus:border-slate-300 focus:bg-white rounded-lg transition-colors font-jetbrains text-sm"
                    placeholder="Latitude"
                    required
                  />
                  <input
                    type="number"
                    step="any"
                    data-testid="bin-lng-input"
                    value={formData.lng}
                    onChange={(e) => setFormData({...formData, lng: e.target.value})}
                    className="px-4 py-3 bg-slate-50 border-transparent focus:border-slate-300 focus:bg-white rounded-lg transition-colors font-jetbrains text-sm"
                    placeholder="Longitude"
                    required
                  />
                </div>
              </div>
              
              <div className="mb-6">
                <label className="block text-slate-700 font-manrope font-semibold mb-2">
                  Capacity (Liters)
                </label>
                <input
                  type="number"
                  data-testid="bin-capacity-input"
                  value={formData.capacity}
                  onChange={(e) => setFormData({...formData, capacity: e.target.value})}
                  className="w-full px-4 py-3 bg-slate-50 border-transparent focus:border-slate-300 focus:bg-white rounded-lg transition-colors"
                  placeholder="e.g., 100"
                  required
                />
              </div>
              
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setFormData({ dept: '', lat: '', lng: '', capacity: '' });
                  }}
                  data-testid="cancel-bin-btn"
                  className="flex-1 py-3 bg-slate-200 text-slate-700 rounded-full font-manrope font-bold hover:bg-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  data-testid="submit-bin-btn"
                  className="flex-1 py-3 bg-green-700 text-white rounded-full font-manrope font-bold hover:bg-green-800 transition-colors disabled:opacity-50"
                >
                  {loading ? 'Creating...' : 'Create Bin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BinManagement;