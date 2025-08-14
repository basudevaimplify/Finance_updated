#!/bin/bash

# Comprehensive End-to-End Testing Script for Document Upload Feature
# Based on all test cases defined in the analysis

echo "========================================="
echo "QRT CLOSURE AGENT - COMPREHENSIVE E2E TESTING"
echo "========================================="

BASE_URL="http://localhost:5000"
TEST_RESULTS=()

# Function to get session token
get_session_token() {
    local token=$(curl -s -X POST ${BASE_URL}/api/auth/login \
        -H "Content-Type: application/json" \
        -d '{"email": "test@company.com", "password": "secret123"}' | \
        grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    echo $token
}

# Function to run test and record result
run_test() {
    local test_id="$1"
    local test_name="$2"
    local expected_status="$3"
    local command="$4"
    
    echo ""
    echo "=== $test_id: $test_name ==="
    
    local actual_status=$(eval $command 2>/dev/null | tail -1 | grep -o '[0-9][0-9][0-9]')
    
    if [[ "$actual_status" == "$expected_status" ]]; then
        echo "✅ PASS - Status: $actual_status"
        TEST_RESULTS+=("✅ $test_id: PASS")
    else
        echo "❌ FAIL - Expected: $expected_status, Got: $actual_status"
        TEST_RESULTS+=("❌ $test_id: FAIL (Expected: $expected_status, Got: $actual_status)")
    fi
}

# Function to run test with response validation
run_test_with_response() {
    local test_id="$1"
    local test_name="$2"
    local expected_pattern="$3"
    local command="$4"
    
    echo ""
    echo "=== $test_id: $test_name ==="
    
    local response=$(eval $command 2>/dev/null)
    local status=$(echo "$response" | tail -1 | grep -o '[0-9][0-9][0-9]')
    
    if echo "$response" | grep -q "$expected_pattern"; then
        echo "✅ PASS - Contains: $expected_pattern"
        TEST_RESULTS+=("✅ $test_id: PASS")
    else
        echo "❌ FAIL - Response does not contain: $expected_pattern"
        echo "Response: $response"
        TEST_RESULTS+=("❌ $test_id: FAIL")
    fi
}

echo ""
echo "Phase 1: Authentication & Authorization Tests"
echo "============================================="

# TC-AUTH-001: Upload without authentication
run_test "TC-AUTH-001" "Upload without authentication" "401" \
    "curl -X POST ${BASE_URL}/api/upload -F 'file=@attached_assets/bank_statement_q1_2025_1754913384520.pdf' -w 'Status: %{http_code}'"

# TC-AUTH-002: Upload with invalid token
run_test "TC-AUTH-002" "Upload with invalid token" "401" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer invalid-token' -F 'file=@attached_assets/bank_statement_q1_2025_1754913384520.pdf' -w 'Status: %{http_code}'"

echo ""
echo "Phase 2: File Validation Tests"
echo "==============================="

# Get valid session token for subsequent tests
SESSION_TOKEN=$(get_session_token)
echo "Using session token: $SESSION_TOKEN"

# TC-FILE-001: Upload valid PDF file
run_test_with_response "TC-FILE-001" "Upload valid PDF file" "bank_statement" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/bank_statement_q1_2025_1754913384520.pdf' -w 'Status: %{http_code}'"

# Refresh token for next test
SESSION_TOKEN=$(get_session_token)

# TC-FILE-002: Upload valid Excel file (Purchase Register)
run_test_with_response "TC-FILE-002" "Upload Excel file - Purchase Register" "purchase_register" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/purchase_register_q1_2025_1754913384520.xlsx' -w 'Status: %{http_code}'"

# Refresh token for next test
SESSION_TOKEN=$(get_session_token)

# TC-FILE-003: Upload valid Excel file (Sales Register)
run_test_with_response "TC-FILE-003" "Upload Excel file - Sales Register" "sales_register" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/sales_register_q1_2025_1754913384521.xlsx' -w 'Status: %{http_code}'"

echo ""
echo "Phase 3: Document Classification Tests"
echo "====================================="

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-001: Bank statement classification
run_test_with_response "TC-CLASS-001" "Bank Statement Classification" "bank_statement" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Bank Statement_1754893599363.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-002: Trial balance classification
run_test_with_response "TC-CLASS-002" "Trial Balance Classification" "trial_balance" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Trail Balance_1754893599365.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-003: P&L classification
run_test_with_response "TC-CLASS-003" "P&L Classification" "profit_loss" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/PandL_1754893599365.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-004: Balance sheet classification
run_test_with_response "TC-CLASS-004" "Balance Sheet Classification" "balance_sheet" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/BSheet_1754893599364.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-005: Purchase register classification
run_test_with_response "TC-CLASS-005" "Purchase Register Classification" "purchase_register" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Purchases_1754893599365.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-006: Sales register classification
run_test_with_response "TC-CLASS-006" "Sales Register Classification" "sales_register" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Sales_1754893599365.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-007: Journal classification
run_test_with_response "TC-CLASS-007" "Journal Vouchers Classification" "journal" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Journal Vouchers_1754893599364.xlsx' -w 'Status: %{http_code}'"

# Refresh token
SESSION_TOKEN=$(get_session_token)

# TC-CLASS-008: Cash transactions classification
run_test_with_response "TC-CLASS-008" "Cash Transactions Classification" "cash_transactions" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@attached_assets/Cash Transactions_1754893599364.xlsx' -w 'Status: %{http_code}'"

echo ""
echo "Phase 4: Integration Tests"
echo "=========================="

# Refresh token
SESSION_TOKEN=$(get_session_token)

# Test document retrieval
echo ""
echo "=== Checking uploaded documents ==="
curl -X GET ${BASE_URL}/api/documents \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -H "Content-Type: application/json"

echo ""
echo ""
echo "========================================="
echo "TEST SUMMARY"
echo "========================================="

for result in "${TEST_RESULTS[@]}"; do
    echo "$result"
done

PASS_COUNT=$(printf '%s\n' "${TEST_RESULTS[@]}" | grep -c "✅")
FAIL_COUNT=$(printf '%s\n' "${TEST_RESULTS[@]}" | grep -c "❌")
TOTAL_COUNT=${#TEST_RESULTS[@]}

echo ""
echo "Total Tests: $TOTAL_COUNT"
echo "Passed: $PASS_COUNT"
echo "Failed: $FAIL_COUNT"
echo "Success Rate: $(( PASS_COUNT * 100 / TOTAL_COUNT ))%"
echo "========================================="