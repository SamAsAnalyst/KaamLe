import requests
import sys
import json
from datetime import datetime, timedelta

class KaamleOdishaAPITester:
    def __init__(self, base_url="https://workerhub.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.worker_id = None
        self.booking_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root endpoint"""
        return self.run_test("Root Endpoint", "GET", "", 200)

    def test_locations_endpoint(self):
        """Test locations and categories endpoint"""
        success, response = self.run_test("Get Locations & Categories", "GET", "api/locations", 200)
        
        if success:
            # Validate response structure
            if 'locations' in response and 'categories' in response:
                locations = response['locations']
                categories = response['categories']
                
                # Check for expected Odisha cities
                expected_cities = ['Bhubaneswar', 'Cuttack', 'Rourkela']
                found_cities = [city for city in expected_cities if city in locations]
                print(f"   Found expected cities: {found_cities}")
                
                # Check for expected categories
                expected_categories = ['House Maids', 'Plumbers', 'Electricians']
                found_categories = [cat for cat in expected_categories if cat in categories]
                print(f"   Found expected categories: {found_categories}")
                
                return len(found_cities) >= 2 and len(found_categories) >= 2
            else:
                print("   ❌ Missing 'locations' or 'categories' in response")
                return False
        return success

    def test_workers_endpoint(self):
        """Test workers endpoint without filters"""
        success, response = self.run_test("Get All Workers", "GET", "api/workers", 200)
        
        if success and 'workers' in response:
            workers = response['workers']
            print(f"   Found {len(workers)} workers")
            
            if len(workers) > 0:
                # Store first worker ID for profile test
                self.worker_id = workers[0]['id']
                print(f"   Sample worker: {workers[0]['name']} - {workers[0]['category']}")
                
                # Validate worker structure
                required_fields = ['id', 'name', 'category', 'location', 'rate_per_hour', 'rate_per_day', 'rating']
                worker = workers[0]
                missing_fields = [field for field in required_fields if field not in worker]
                
                if missing_fields:
                    print(f"   ❌ Missing fields in worker data: {missing_fields}")
                    return False
                else:
                    print(f"   ✅ Worker data structure is valid")
                    return True
            else:
                print("   ❌ No workers found")
                return False
        return success

    def test_workers_with_location_filter(self):
        """Test workers endpoint with location filter"""
        return self.run_test(
            "Get Workers by Location (Bhubaneswar)", 
            "GET", 
            "api/workers", 
            200, 
            params={'location': 'Bhubaneswar'}
        )

    def test_workers_with_category_filter(self):
        """Test workers endpoint with category filter"""
        return self.run_test(
            "Get Workers by Category (Plumbers)", 
            "GET", 
            "api/workers", 
            200, 
            params={'category': 'Plumbers'}
        )

    def test_workers_with_both_filters(self):
        """Test workers endpoint with both location and category filters"""
        return self.run_test(
            "Get Workers by Location & Category", 
            "GET", 
            "api/workers", 
            200, 
            params={'location': 'Bhubaneswar', 'category': 'Plumbers'}
        )

    def test_worker_profile(self):
        """Test individual worker profile endpoint"""
        if not self.worker_id:
            print("❌ No worker ID available for profile test")
            return False
            
        return self.run_test(
            f"Get Worker Profile ({self.worker_id[:8]}...)", 
            "GET", 
            f"api/workers/{self.worker_id}", 
            200
        )

    def test_invalid_worker_profile(self):
        """Test worker profile with invalid ID"""
        success, response = self.run_test(
            "Get Invalid Worker Profile", 
            "GET", 
            "api/workers/invalid-id", 
            404
        )
        return success  # 404 is expected for invalid ID

    def test_create_booking(self):
        """Test booking creation"""
        if not self.worker_id:
            print("❌ No worker ID available for booking test")
            return False

        # Calculate service date (tomorrow)
        service_date = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
        
        booking_data = {
            "worker_id": self.worker_id,
            "customer_name": "Test Customer",
            "customer_phone": "+91-9876543210",
            "customer_address": "Test Address, Bhubaneswar, Odisha",
            "service_date": service_date,
            "service_time": "10:00",
            "service_type": "hourly",
            "duration": 4,
            "special_requirements": "Test booking for API testing"
        }

        success, response = self.run_test(
            "Create Booking", 
            "POST", 
            "api/bookings", 
            200,  # Backend returns 200, not 201
            data=booking_data
        )
        
        if success and 'booking_id' in response:
            self.booking_id = response['booking_id']
            print(f"   Created booking ID: {self.booking_id}")
            return True
        return success

    def test_create_payment_order(self):
        """Test payment order creation"""
        if not self.booking_id:
            print("❌ No booking ID available for payment test")
            return False

        payment_data = {
            "amount": 80000,  # ₹800 in paise
            "currency": "INR",
            "booking_id": self.booking_id
        }

        success, response = self.run_test(
            "Create Payment Order", 
            "POST", 
            "api/create-payment-order", 
            200, 
            data=payment_data
        )
        
        if success:
            # Check if response contains required Razorpay fields
            required_fields = ['order_id', 'amount', 'currency', 'key']
            missing_fields = [field for field in required_fields if field not in response]
            
            if missing_fields:
                print(f"   ❌ Missing fields in payment response: {missing_fields}")
                return False
            else:
                print(f"   ✅ Payment order created with Razorpay key: {response.get('key', 'N/A')}")
                return True
        return success

    def test_get_booking(self):
        """Test get booking by ID"""
        if not self.booking_id:
            print("❌ No booking ID available for get booking test")
            return False
            
        return self.run_test(
            f"Get Booking ({self.booking_id[:8]}...)", 
            "GET", 
            f"api/bookings/{self.booking_id}", 
            200
        )

    def test_invalid_booking_endpoints(self):
        """Test various invalid scenarios"""
        print("\n🔍 Testing Invalid Scenarios...")
        
        # Test invalid booking creation (missing required fields)
        invalid_booking = {
            "worker_id": "invalid-id",
            "customer_name": "",  # Empty required field
        }
        
        success1, _ = self.run_test(
            "Invalid Booking Creation", 
            "POST", 
            "api/bookings", 
            422,  # Validation error expected
            data=invalid_booking
        )
        
        # Test get non-existent booking
        success2, _ = self.run_test(
            "Get Non-existent Booking", 
            "GET", 
            "api/bookings/invalid-booking-id", 
            404
        )
        
        return success1 and success2

def main():
    print("🚀 Starting Kaamle Odisha API Testing...")
    print("=" * 60)
    
    tester = KaamleOdishaAPITester()
    
    # Run all tests in sequence
    test_methods = [
        tester.test_root_endpoint,
        tester.test_locations_endpoint,
        tester.test_workers_endpoint,
        tester.test_workers_with_location_filter,
        tester.test_workers_with_category_filter,
        tester.test_workers_with_both_filters,
        tester.test_worker_profile,
        tester.test_invalid_worker_profile,
        tester.test_create_booking,
        tester.test_create_payment_order,
        tester.test_get_booking,
        tester.test_invalid_booking_endpoints
    ]
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS:")
    print(f"   Tests Run: {tester.tests_run}")
    print(f"   Tests Passed: {tester.tests_passed}")
    print(f"   Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed! Backend API is working correctly.")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed. Check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())