import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, MapPin, Star, Phone, Calendar, Clock, User, CheckCircle, ArrowRight, Filter, Heart, Shield } from 'lucide-react';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Badge } from './components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Textarea } from './components/ui/textarea';
import { toast } from 'sonner';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

function App() {
  const [currentView, setCurrentView] = useState('home');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [workers, setWorkers] = useState([]);
  const [locations, setLocations] = useState({});
  const [categories, setCategories] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [loading, setLoading] = useState(false);

  // Booking state
  const [bookingData, setBookingData] = useState({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    serviceDate: '',
    serviceTime: '',
    serviceType: 'hourly',
    duration: 1,
    specialRequirements: ''
  });

  useEffect(() => {
    fetchLocationsAndCategories();
  }, []);

  const fetchLocationsAndCategories = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/locations`);
      setLocations(response.data.locations);
      setCategories(response.data.categories);
    } catch (error) {
      console.error('Error fetching locations:', error);
      toast.error('Failed to load locations');
    }
  };

  const searchWorkers = async () => {
    if (!selectedLocation) {
      toast.error('Please select a location first');
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedLocation) params.append('location', selectedLocation);
      if (selectedCategory && selectedCategory !== 'all') params.append('category', selectedCategory);

      const response = await axios.get(`${API_BASE_URL}/api/workers?${params}`);
      setWorkers(response.data.workers);
      setCurrentView('results');
    } catch (error) {
      console.error('Error fetching workers:', error);
      toast.error('Failed to fetch workers');
    } finally {
      setLoading(false);
    }
  };

  const viewWorkerProfile = async (workerId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/workers/${workerId}`);
      setSelectedWorker(response.data);
      setCurrentView('profile');
    } catch (error) {
      console.error('Error fetching worker profile:', error);
      toast.error('Failed to load worker profile');
    }
  };

  const handleBooking = async () => {
    if (!selectedWorker) return;

    // Validation
    if (!bookingData.customerName || !bookingData.customerPhone || !bookingData.customerAddress || 
        !bookingData.serviceDate || !bookingData.serviceTime) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const bookingRequest = {
        worker_id: selectedWorker.id,
        customer_name: bookingData.customerName,
        customer_phone: bookingData.customerPhone,
        customer_address: bookingData.customerAddress,
        service_date: bookingData.serviceDate,
        service_time: bookingData.serviceTime,
        service_type: bookingData.serviceType,
        duration: parseInt(bookingData.duration),
        special_requirements: bookingData.specialRequirements
      };

      const response = await axios.post(`${API_BASE_URL}/api/bookings`, bookingRequest);
      
      // Calculate amount for payment
      const amount = bookingData.serviceType === 'hourly' 
        ? selectedWorker.rate_per_hour * bookingData.duration
        : selectedWorker.rate_per_day * bookingData.duration;

      // Initiate payment
      initiatePayment(response.data.booking_id, amount * 100); // Convert to paise
      
    } catch (error) {
      console.error('Error creating booking:', error);
      toast.error('Failed to create booking');
    }
  };

  const initiatePayment = async (bookingId, amount) => {
    try {
      // Create payment order
      const orderResponse = await axios.post(`${API_BASE_URL}/api/create-payment-order`, {
        amount: amount,
        currency: 'INR',
        booking_id: bookingId
      });

      const options = {
        key: orderResponse.data.key,
        amount: orderResponse.data.amount,
        currency: orderResponse.data.currency,
        order_id: orderResponse.data.order_id,
        name: 'Kaamle Odisha',
        description: `Booking for ${selectedWorker.name}`,
        handler: async (response) => {
          // Verify payment
          try {
            await axios.post(`${API_BASE_URL}/api/verify-payment`, {
              ...response,
              booking_id: bookingId
            });
            toast.success('Booking confirmed! Payment successful.');
            setCurrentView('success');
          } catch (error) {
            toast.error('Payment verification failed');
          }
        },
        prefill: {
          name: bookingData.customerName,
          contact: bookingData.customerPhone
        },
        theme: {
          color: '#059669'
        }
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();

    } catch (error) {
      console.error('Error initiating payment:', error);
      toast.error('Payment initialization failed');
    }
  };

  const HomeView = () => (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-emerald-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center">
                <span className="text-white font-bold text-lg">K</span>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Kaamle Odisha</h1>
                <p className="text-xs text-gray-500">Find trusted workers</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="ghost" className="text-gray-600 hover:text-emerald-600">
                <User className="w-4 h-4 mr-2" />
                Sign In
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div className="space-y-4">
                <h2 className="text-5xl font-bold text-gray-900 leading-tight">
                  Find <span className="text-emerald-600">Trusted Workers</span> 
                  <br />Across Odisha
                </h2>
                <p className="text-xl text-gray-600 leading-relaxed">
                  Connect with verified daily wage workers - maids, cooks, plumbers, electricians and more. 
                  Safe, reliable, and at your doorstep.
                </p>
              </div>

              {/* Search Form */}
              <div className="bg-white rounded-2xl shadow-xl p-6 border border-gray-100">
                <div className="grid md:grid-cols-2 gap-4 mb-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Select Location</label>
                    <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                      <SelectTrigger className="w-full">
                        <MapPin className="w-4 h-4 mr-2 text-emerald-600" />
                        <SelectValue placeholder="Choose your city" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.keys(locations).map(city => (
                          <SelectItem key={city} value={city}>
                            {city} ({locations[city]})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Service Category</label>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                      <SelectTrigger className="w-full">
                        <Filter className="w-4 h-4 mr-2 text-emerald-600" />
                        <SelectValue placeholder="All categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories.map(category => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button 
                  onClick={searchWorkers} 
                  disabled={loading || !selectedLocation}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-lg font-medium"
                  size="lg"
                >
                  {loading ? 'Searching...' : 'Find Workers'}
                  <Search className="w-5 h-5 ml-2" />
                </Button>
              </div>

              {/* Trust Indicators */}
              <div className="flex items-center space-x-8 text-sm text-gray-600">
                <div className="flex items-center space-x-2">
                  <Shield className="w-5 h-5 text-emerald-600" />
                  <span>Verified Workers</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <span>Background Checked</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Star className="w-5 h-5 text-emerald-600" />
                  <span>Rated & Reviewed</span>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                <img 
                  src="https://images.unsplash.com/photo-1505798577917-a65157d3320a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1NzZ8MHwxfHNlYXJjaHwxfHxob21lJTIwc2VydmljZXN8ZW58MHx8fHwxNzU1MTMwNjYxfDA&ixlib=rb-4.1.0&q=85"
                  alt="Professional Worker"
                  className="rounded-2xl shadow-lg w-full h-48 object-cover"
                />
                <img 
                  src="https://images.unsplash.com/photo-1686178827149-6d55c72d81df?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1NzZ8MHwxfHNlYXJjaHwzfHxob21lJTIwc2VydmljZXN8ZW58MHx8fHwxNzU1MTMwNjYxfDA&ixlib=rb-4.1.0&q=85"
                  alt="Cleaning Service"
                  className="rounded-2xl shadow-lg w-full h-48 object-cover mt-8"
                />
                <img 
                  src="https://images.unsplash.com/photo-1617707627787-4af2ae42ef87?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwzfHxkYWlseSUyMHdvcmtlcnN8ZW58MHx8fHwxNzU1MTMwNjQzfDA&ixlib=rb-4.1.0&q=85"
                  alt="Construction Worker"
                  className="rounded-2xl shadow-lg w-full h-48 object-cover -mt-8"
                />
                <img 
                  src="https://images.unsplash.com/photo-1579580033453-2327e067baa9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzd8MHwxfHNlYXJjaHwzfHxwbHVtYmVyJTIwZWxlY3RyaWNpYW58ZW58MHx8fHwxNzU1MTMwNjUzfDA&ixlib=rb-4.1.0&q=85"
                  alt="Skilled Worker"
                  className="rounded-2xl shadow-lg w-full h-48 object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold text-gray-900 mb-4">Popular Services</h3>
            <p className="text-gray-600 text-lg">Choose from our wide range of verified professionals</p>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {categories.slice(0, 8).map((category, index) => (
              <Card 
                key={category} 
                className="cursor-pointer hover:shadow-lg transition-all duration-300 border-gray-200 hover:border-emerald-200"
                onClick={() => {
                  setSelectedCategory(category);
                  if (selectedLocation) searchWorkers();
                }}
              >
                <CardContent className="p-6 text-center">
                  <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-emerald-600 font-bold text-lg">{category.charAt(0)}</span>
                  </div>
                  <h4 className="font-semibold text-gray-900 mb-1">{category}</h4>
                  <p className="text-sm text-gray-500">Available 24/7</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );

  const ResultsView = () => (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Button 
              variant="ghost" 
              onClick={() => setCurrentView('home')}
              className="mb-4"
            >
              ← Back to Search
            </Button>
            <h2 className="text-2xl font-bold text-gray-900">
              Workers in {selectedLocation}
              {selectedCategory && ` - ${selectedCategory}`}
            </h2>
            <p className="text-gray-600">{workers.length} workers found</p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map(worker => (
            <Card key={worker.id} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader className="pb-4">
                <div className="flex items-start space-x-4">
                  <img 
                    src={worker.profile_image} 
                    alt={worker.name}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{worker.name}</CardTitle>
                      {worker.verified && (
                        <CheckCircle className="w-5 h-5 text-emerald-600" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600">{worker.category}</p>
                    <div className="flex items-center mt-2">
                      <Star className="w-4 h-4 text-yellow-400 fill-current" />
                      <span className="text-sm font-medium ml-1">{worker.rating}</span>
                      <span className="text-sm text-gray-500 ml-1">({worker.total_reviews})</span>
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center text-sm text-gray-600">
                    <MapPin className="w-4 h-4 mr-2" />
                    {worker.location}, {worker.district}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Hourly Rate</p>
                      <p className="font-semibold text-emerald-600">₹{worker.rate_per_hour}/hr</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Daily Rate</p>
                      <p className="font-semibold text-emerald-600">₹{worker.rate_per_day}/day</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 mt-3">
                    {worker.skills.slice(0, 2).map(skill => (
                      <Badge key={skill} variant="secondary" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                    {worker.skills.length > 2 && (
                      <Badge variant="outline" className="text-xs">
                        +{worker.skills.length - 2} more
                      </Badge>
                    )}
                  </div>

                  <Button 
                    onClick={() => viewWorkerProfile(worker.id)}
                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700"
                  >
                    View Profile & Book
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );

  const ProfileView = () => (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Button 
          variant="ghost" 
          onClick={() => setCurrentView('results')}
          className="mb-6"
        >
          ← Back to Results
        </Button>

        {selectedWorker && (
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Worker Profile */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <div className="flex items-start space-x-6">
                    <img 
                      src={selectedWorker.profile_image} 
                      alt={selectedWorker.name}
                      className="w-24 h-24 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <CardTitle className="text-2xl">{selectedWorker.name}</CardTitle>
                        {selectedWorker.verified && (
                          <CheckCircle className="w-6 h-6 text-emerald-600" />
                        )}
                      </div>
                      <p className="text-gray-600 text-lg mb-3">{selectedWorker.category}</p>
                      
                      <div className="flex items-center space-x-4 mb-4">
                        <div className="flex items-center">
                          <Star className="w-5 h-5 text-yellow-400 fill-current" />
                          <span className="font-medium ml-1">{selectedWorker.rating}</span>
                          <span className="text-gray-500 ml-1">({selectedWorker.total_reviews} reviews)</span>
                        </div>
                        <div className="flex items-center text-gray-600">
                          <MapPin className="w-4 h-4 mr-1" />
                          {selectedWorker.location}
                        </div>
                      </div>

                      <div className="flex items-center space-x-6">
                        <div>
                          <p className="text-sm text-gray-600">Experience</p>
                          <p className="font-semibold">{selectedWorker.experience} years</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600">Availability</p>
                          <Badge className="bg-emerald-100 text-emerald-800">
                            {selectedWorker.availability}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-semibold mb-3">About</h3>
                      <p className="text-gray-600">{selectedWorker.description}</p>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-3">Skills</h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedWorker.skills.map(skill => (
                          <Badge key={skill} variant="secondary">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-3">Pricing</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-emerald-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Hourly Rate</p>
                          <p className="text-2xl font-bold text-emerald-600">₹{selectedWorker.rate_per_hour}</p>
                          <p className="text-xs text-gray-500">per hour</p>
                        </div>
                        <div className="bg-emerald-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Daily Rate</p>
                          <p className="text-2xl font-bold text-emerald-600">₹{selectedWorker.rate_per_day}</p>
                          <p className="text-xs text-gray-500">per day (8 hours)</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Booking Form */}
            <div>
              <Card className="sticky top-8">
                <CardHeader>
                  <CardTitle>Book This Worker</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Your Name *</label>
                      <Input 
                        value={bookingData.customerName}
                        onChange={(e) => setBookingData({...bookingData, customerName: e.target.value})}
                        placeholder="Enter your full name"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium">Phone Number *</label>
                      <Input 
                        value={bookingData.customerPhone}
                        onChange={(e) => setBookingData({...bookingData, customerPhone: e.target.value})}
                        placeholder="+91 XXXXXXXXXX"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium">Address *</label>
                      <Textarea 
                        value={bookingData.customerAddress}
                        onChange={(e) => setBookingData({...bookingData, customerAddress: e.target.value})}
                        placeholder="Enter complete address"
                        rows={3}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium">Service Date *</label>
                        <Input 
                          type="date"
                          value={bookingData.serviceDate}
                          onChange={(e) => setBookingData({...bookingData, serviceDate: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium">Time *</label>
                        <Input 
                          type="time"
                          value={bookingData.serviceTime}
                          onChange={(e) => setBookingData({...bookingData, serviceTime: e.target.value})}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium">Service Type *</label>
                      <Select 
                        value={bookingData.serviceType} 
                        onValueChange={(value) => setBookingData({...bookingData, serviceType: value})}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hourly">Hourly Basis</SelectItem>
                          <SelectItem value="daily">Daily Basis</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium">
                        Duration ({bookingData.serviceType === 'hourly' ? 'hours' : 'days'}) *
                      </label>
                      <Input 
                        type="number"
                        min="1"
                        value={bookingData.duration}
                        onChange={(e) => setBookingData({...bookingData, duration: e.target.value})}
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium">Special Requirements</label>
                      <Textarea 
                        value={bookingData.specialRequirements}
                        onChange={(e) => setBookingData({...bookingData, specialRequirements: e.target.value})}
                        placeholder="Any specific requirements..."
                        rows={2}
                      />
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">Total Amount:</span>
                        <span className="text-xl font-bold text-emerald-600">
                          ₹{bookingData.serviceType === 'hourly' 
                            ? selectedWorker.rate_per_hour * bookingData.duration
                            : selectedWorker.rate_per_day * bookingData.duration}
                        </span>
                      </div>
                    </div>

                    <Button 
                      onClick={handleBooking}
                      className="w-full bg-emerald-600 hover:bg-emerald-700"
                      size="lg"
                    >
                      Book Now & Pay
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const SuccessView = () => (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <Card className="max-w-md mx-auto text-center">
        <CardContent className="p-8">
          <CheckCircle className="w-16 h-16 text-emerald-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h2>
          <p className="text-gray-600 mb-6">
            Your booking has been confirmed and payment was successful. 
            The worker will contact you soon.
          </p>
          <Button 
            onClick={() => setCurrentView('home')}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            Book Another Worker
          </Button>
        </CardContent>
      </Card>
    </div>
  );

  // Render current view
  const renderView = () => {
    switch(currentView) {
      case 'home': return <HomeView />;
      case 'results': return <ResultsView />;
      case 'profile': return <ProfileView />;
      case 'success': return <SuccessView />;
      default: return <HomeView />;
    }
  };

  return (
    <div className="App">
      {renderView()}
    </div>
  );
}

export default App;