import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../App';
import axios from 'axios';

const PhotoUpload = () => {
  const navigate = useNavigate();
  const [bins, setBins] = useState([]);
  const [selectedBin, setSelectedBin] = useState('');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);
  
  useEffect(() => {
    loadBins();
    getLocation();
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
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setError(null);
        },
        (error) => {
          setError('Please enable location access to use this feature');
        }
      );
    } else {
      setError('Geolocation is not supported by your browser');
    }
  };
  
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!selectedBin || !image || !location) {
      setError('Please select a bin, take a photo, and enable location');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('file', image);
      
      const uploadRes = await axios.post(`${API}/photos/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      
      const analyzeRes = await axios.post(`${API}/photos/analyze`, {
        image_base64: uploadRes.data.image_base64,
        bin_id: selectedBin,
        lat: location.lat,
        lng: location.lng,
      });
      
      setResult(analyzeRes.data);
      setLoading(false);
      
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (error) {
      console.error('Error:', error);
      setError(error.response?.data?.detail || 'Failed to analyze photo. Please try again.');
      setLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-manrope font-extrabold text-slate-900 tracking-tight">
              Report Bin
            </h1>
            <p className="text-slate-600 mt-2">Upload photo with GPS location</p>
          </div>
          <button
            onClick={() => navigate('/')}
            data-testid="back-home-btn"
            className="px-6 py-3 bg-slate-900 text-white rounded-full hover:bg-slate-800 transition-all duration-300 hover:shadow-lg"
          >
            ← Home
          </button>
        </div>
        
        <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-sm">
          {result ? (
            <div className="text-center slide-in" data-testid="upload-success">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-manrope font-bold text-slate-900 mb-2">Analysis Complete!</h2>
              <p className="text-slate-600 mb-4">Fill Level: {result.fill_percent.toFixed(1)}%</p>
              <div className="w-full bg-slate-200 rounded-full h-4 mb-4">
                <div
                  className={`h-4 rounded-full transition-all duration-500 ${
                    result.fill_percent > 75 ? 'bg-red-600' :
                    result.fill_percent > 50 ? 'bg-orange-500' :
                    'bg-green-700'
                  }`}
                  style={{ width: `${result.fill_percent}%` }}
                ></div>
              </div>
              {result.fill_percent > 75 && (
                <p className="text-sm text-red-600 font-semibold">
                  ⚠️ Task automatically created for cleaning crew
                </p>
              )}
              <p className="text-sm text-slate-500 mt-4">Redirecting to dashboard...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="mb-6">
                <label className="block text-slate-700 font-manrope font-semibold mb-2">
                  Select Bin
                </label>
                <select
                  data-testid="bin-select"
                  value={selectedBin}
                  onChange={(e) => setSelectedBin(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border-transparent focus:border-slate-300 focus:bg-white rounded-lg transition-colors"
                  required
                >
                  <option value="">Choose a bin...</option>
                  {bins.map(bin => (
                    <option key={bin.id} value={bin.id}>
                      {bin.dept} - {bin.capacity}L
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="mb-6">
                <label className="block text-slate-700 font-manrope font-semibold mb-2">
                  Take Photo
                </label>
                <div className="camera-overlay">
                  {imagePreview ? (
                    <div className="relative">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="w-full rounded-lg"
                        data-testid="image-preview"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImage(null);
                          setImagePreview(null);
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
                      data-testid="photo-upload-area"
                    >
                      <svg className="w-12 h-12 text-slate-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <p className="text-slate-600 font-dm-sans">Click to capture or upload photo</p>
                      <p className="text-xs text-slate-500 mt-2">Position bin in center of frame</p>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageChange}
                    className="hidden"
                    data-testid="file-input"
                  />
                </div>
              </div>
              
              <div className="mb-6">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                  <div>
                    <div className="text-slate-700 font-manrope font-semibold">GPS Location</div>
                    {location ? (
                      <div className="text-xs text-slate-500 mt-1 font-jetbrains">
                        {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 mt-1">Detecting location...</div>
                    )}
                  </div>
                  {location ? (
                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                      <svg className="w-5 h-5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={getLocation}
                      className="text-sm text-orange-500 hover:text-orange-600 font-semibold"
                    >
                      Retry
                    </button>
                  )}
                </div>
              </div>
              
              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg" data-testid="error-message">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}
              
              <button
                type="submit"
                disabled={loading || !selectedBin || !image || !location}
                data-testid="submit-photo-btn"
                className="w-full py-4 bg-slate-900 text-white rounded-full font-manrope font-bold hover:bg-slate-800 transition-all duration-300 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Analyzing...
                  </span>
                ) : (
                  'Submit Report'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhotoUpload;