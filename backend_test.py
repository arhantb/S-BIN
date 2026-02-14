import requests
import sys
import base64
import json
from datetime import datetime
from io import BytesIO
from PIL import Image

class CampusWasteAPITester:
    def __init__(self, base_url="https://cleancampus.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_bins = []
        self.created_tasks = []

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    # Remove Content-Type for file uploads
                    headers.pop('Content-Type', None)
                    response = requests.post(url, files=files, headers=headers)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers)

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

    def create_test_image(self):
        """Create a test bin image with realistic content"""
        # Create a simple test image with some visual features
        img = Image.new('RGB', (400, 300), color='lightgray')
        
        # Add some visual features to make it realistic
        from PIL import ImageDraw
        draw = ImageDraw.Draw(img)
        
        # Draw a bin-like rectangle
        draw.rectangle([100, 50, 300, 250], fill='darkgray', outline='black', width=3)
        # Add some waste items
        draw.ellipse([120, 80, 160, 120], fill='brown')  # waste item 1
        draw.rectangle([180, 90, 220, 130], fill='green')  # waste item 2
        draw.ellipse([240, 100, 280, 140], fill='red')  # waste item 3
        
        # Convert to base64
        buffer = BytesIO()
        img.save(buffer, format='JPEG')
        img_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        return img_base64

    def test_root_endpoint(self):
        """Test API root endpoint"""
        success, response = self.run_test(
            "API Root",
            "GET",
            "",
            200
        )
        return success

    def test_create_bin(self, dept, lat, lng, capacity):
        """Test bin creation"""
        success, response = self.run_test(
            f"Create Bin - {dept}",
            "POST",
            "bins",
            200,
            data={
                "dept": dept,
                "lat": lat,
                "lng": lng,
                "capacity": capacity
            }
        )
        if success and 'id' in response:
            self.created_bins.append(response)
            return response['id']
        return None

    def test_get_bins(self):
        """Test getting all bins"""
        success, response = self.run_test(
            "Get All Bins",
            "GET",
            "bins",
            200
        )
        return success, response

    def test_get_bins_by_dept(self, dept):
        """Test getting bins by department"""
        success, response = self.run_test(
            f"Get Bins by Department - {dept}",
            "GET",
            f"bins?dept={dept}",
            200
        )
        return success, response

    def test_get_bin_by_id(self, bin_id):
        """Test getting specific bin"""
        success, response = self.run_test(
            f"Get Bin by ID - {bin_id}",
            "GET",
            f"bins/{bin_id}",
            200
        )
        return success, response

    def test_photo_analyze(self, bin_id, lat, lng):
        """Test photo analysis with AI"""
        image_base64 = self.create_test_image()
        
        success, response = self.run_test(
            "Analyze Photo with AI",
            "POST",
            "photos/analyze",
            200,
            data={
                "image_base64": image_base64,
                "bin_id": bin_id,
                "lat": lat,
                "lng": lng
            }
        )
        return success, response

    def test_photo_analyze_wrong_gps(self, bin_id):
        """Test photo analysis with wrong GPS (should fail)"""
        image_base64 = self.create_test_image()
        
        success, response = self.run_test(
            "Analyze Photo - Wrong GPS (Should Fail)",
            "POST",
            "photos/analyze",
            400,  # Should fail with 400
            data={
                "image_base64": image_base64,
                "bin_id": bin_id,
                "lat": 40.0000,  # Far from test coordinates
                "lng": -120.0000
            }
        )
        return success

    def test_get_tasks(self):
        """Test getting all tasks"""
        success, response = self.run_test(
            "Get All Tasks",
            "GET",
            "tasks",
            200
        )
        return success, response

    def test_get_tasks_by_status(self, status):
        """Test getting tasks by status"""
        success, response = self.run_test(
            f"Get Tasks by Status - {status}",
            "GET",
            f"tasks?status={status}",
            200
        )
        return success, response

    def test_complete_task(self, task_id, lat, lng):
        """Test task completion"""
        image_base64 = self.create_test_image()
        
        success, response = self.run_test(
            f"Complete Task - {task_id}",
            "PATCH",
            f"tasks/{task_id}/complete",
            200,
            data={
                "lat": lat,
                "lng": lng,
                "image_base64": image_base64
            }
        )
        return success, response

    def test_complete_task_wrong_gps(self, task_id):
        """Test task completion with wrong GPS (should fail)"""
        image_base64 = self.create_test_image()
        
        success, response = self.run_test(
            f"Complete Task Wrong GPS - {task_id} (Should Fail)",
            "PATCH",
            f"tasks/{task_id}/complete",
            400,  # Should fail
            data={
                "lat": 40.0000,  # Far from bin location
                "lng": -120.0000,
                "image_base64": image_base64
            }
        )
        return success

    def test_analytics_overview(self):
        """Test analytics overview"""
        success, response = self.run_test(
            "Analytics Overview",
            "GET",
            "analytics/overview",
            200
        )
        return success, response

    def test_bin_analytics(self, bin_id):
        """Test bin-specific analytics"""
        success, response = self.run_test(
            f"Bin Analytics - {bin_id}",
            "GET",
            f"analytics/bin/{bin_id}",
            200
        )
        return success, response

def main():
    print("🧪 Starting Campus Waste Management API Tests")
    print("=" * 60)
    
    tester = CampusWasteAPITester()
    
    # Test 1: API Root
    if not tester.test_root_endpoint():
        print("❌ API Root failed, stopping tests")
        return 1

    # Test 2: Create bins
    print("\n📦 Testing Bin Management...")
    bin1_id = tester.test_create_bin("Computer Science", 37.7749, -122.4194, 100)
    bin2_id = tester.test_create_bin("Engineering", 37.7750, -122.4195, 120)
    
    if not bin1_id or not bin2_id:
        print("❌ Bin creation failed, stopping tests")
        return 1

    # Test 3: Get bins
    tester.test_get_bins()
    tester.test_get_bins_by_dept("Computer Science")
    tester.test_get_bin_by_id(bin1_id)

    # Test 4: Photo analysis
    print("\n📸 Testing Photo Analysis...")
    success, photo_response = tester.test_photo_analyze(bin1_id, 37.7749, -122.4194)
    if success:
        fill_percent = photo_response.get('fill_percent', 0)
        print(f"   AI detected fill level: {fill_percent}%")
    
    # Test GPS validation failure
    tester.test_photo_analyze_wrong_gps(bin1_id)

    # Test 5: Tasks
    print("\n📋 Testing Task Management...")
    success, tasks_response = tester.test_get_tasks()
    tester.test_get_tasks_by_status("pending")
    
    # If there are tasks, test completion
    if success and tasks_response and len(tasks_response) > 0:
        task_id = tasks_response[0]['id']
        bin_id = tasks_response[0]['bin_id']
        
        # Get bin coordinates for task completion
        bin_success, bin_data = tester.test_get_bin_by_id(bin_id)
        if bin_success:
            tester.test_complete_task(task_id, bin_data['lat'], bin_data['lng'])
            tester.test_complete_task_wrong_gps(task_id)

    # Test 6: Analytics
    print("\n📊 Testing Analytics...")
    tester.test_analytics_overview()
    tester.test_bin_analytics(bin1_id)

    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All backend tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())