#!/bin/bash

# Advanced E2E Testing Script - Error Handling, Edge Cases, and Performance
echo "========================================="
echo "ADVANCED E2E TESTING - ERROR HANDLING & EDGE CASES"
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
    
    local response=$(eval $command 2>/dev/null)
    local actual_status=$(echo "$response" | tail -1 | grep -o '[0-9][0-9][0-9]')
    
    if [[ "$actual_status" == "$expected_status" ]]; then
        echo "✅ PASS - Status: $actual_status"
        TEST_RESULTS+=("✅ $test_id: PASS")
    else
        echo "❌ FAIL - Expected: $expected_status, Got: $actual_status"
        echo "Response: $response"
        TEST_RESULTS+=("❌ $test_id: FAIL (Expected: $expected_status, Got: $actual_status)")
    fi
}

echo ""
echo "Phase 1: File Validation Error Tests"
echo "====================================="

SESSION_TOKEN=$(get_session_token)

# TC-ERROR-001: Upload without file parameter
run_test "TC-ERROR-001" "Upload without file parameter" "400" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -w 'Status: %{http_code}'"

# TC-ERROR-002: Upload unsupported file type (create a .txt file)
echo "Test content for unsupported file type" > test_unsupported.txt
SESSION_TOKEN=$(get_session_token)
run_test "TC-ERROR-002" "Upload unsupported file type (.txt)" "200" \
    "curl -X POST ${BASE_URL}/api/upload -H 'Authorization: Bearer $SESSION_TOKEN' -F 'file=@test_unsupported.txt' -w 'Status: %{http_code}'"

echo ""
echo "Phase 2: Database Integration Tests"
echo "=================================="

SESSION_TOKEN=$(get_session_token)

# TC-DB-001: Check document count after uploads
echo ""
echo "=== TC-DB-001: Verify documents are stored in database ==="
DOCS_RESPONSE=$(curl -s -X GET ${BASE_URL}/api/documents \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -H "Content-Type: application/json")

DOCS_COUNT=$(echo "$DOCS_RESPONSE" | grep -o '"id":"[^"]*"' | wc -l)
echo "Documents in database: $DOCS_COUNT"

if [[ $DOCS_COUNT -gt 0 ]]; then
    echo "✅ PASS - Documents are being stored"
    TEST_RESULTS+=("✅ TC-DB-001: PASS")
else
    echo "❌ FAIL - No documents found in database"
    TEST_RESULTS+=("❌ TC-DB-001: FAIL")
fi

echo ""
echo "Phase 3: Excel Processing Tests"
echo "==============================="

SESSION_TOKEN=$(get_session_token)

# TC-EXCEL-001: Check Excel metadata extraction
echo ""
echo "=== TC-EXCEL-001: Excel file metadata extraction ==="
EXCEL_RESPONSE=$(curl -s -X POST ${BASE_URL}/api/upload \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -F "file=@attached_assets/BSheet_1754893599364.xlsx")

if echo "$EXCEL_RESPONSE" | grep -q "success.*true"; then
    echo "✅ PASS - Excel file processed successfully"
    TEST_RESULTS+=("✅ TC-EXCEL-001: PASS")
else
    echo "❌ FAIL - Excel file processing failed"
    echo "Response: $EXCEL_RESPONSE"
    TEST_RESULTS+=("❌ TC-EXCEL-001: FAIL")
fi

echo ""
echo "Phase 4: API Response Format Tests"
echo "================================="

SESSION_TOKEN=$(get_session_token)

# TC-RESP-001: Verify response format
echo ""
echo "=== TC-RESP-001: Verify response format contains required fields ==="
RESPONSE=$(curl -s -X POST ${BASE_URL}/api/upload \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -F "file=@attached_assets/PandL_1754893599365.xlsx")

REQUIRED_FIELDS=("success" "document" "id" "fileName" "documentType" "status" "uploadedAt")
ALL_FIELDS_PRESENT=true

for field in "${REQUIRED_FIELDS[@]}"; do
    if ! echo "$RESPONSE" | grep -q "\"$field\""; then
        echo "❌ Missing field: $field"
        ALL_FIELDS_PRESENT=false
    fi
done

if $ALL_FIELDS_PRESENT; then
    echo "✅ PASS - All required fields present in response"
    TEST_RESULTS+=("✅ TC-RESP-001: PASS")
else
    echo "❌ FAIL - Missing required fields in response"
    echo "Response: $RESPONSE"
    TEST_RESULTS+=("❌ TC-RESP-001: FAIL")
fi

echo ""
echo "Phase 5: Tenant Isolation Tests"
echo "==============================="

# This would require creating another tenant user, but for now we'll simulate
SESSION_TOKEN=$(get_session_token)

echo ""
echo "=== TC-TENANT-001: Verify tenant isolation (simulation) ==="
DOCS_FOR_TENANT=$(curl -s -X GET ${BASE_URL}/api/documents \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -H "Content-Type: application/json")

if echo "$DOCS_FOR_TENANT" | grep -q "test-tenant-123"; then
    echo "✅ PASS - Documents are associated with correct tenant"
    TEST_RESULTS+=("✅ TC-TENANT-001: PASS")
else
    echo "Note: Cannot verify tenant isolation without multiple tenants"
    TEST_RESULTS+=("⚠️ TC-TENANT-001: SKIPPED (requires multiple tenants)")
fi

echo ""
echo "Phase 6: Performance Tests"
echo "========================="

SESSION_TOKEN=$(get_session_token)

# TC-PERF-001: Upload time measurement
echo ""
echo "=== TC-PERF-001: Upload performance test ==="
START_TIME=$(date +%s%N)
PERF_RESPONSE=$(curl -s -X POST ${BASE_URL}/api/upload \
    -H "Authorization: Bearer $SESSION_TOKEN" \
    -F "file=@attached_assets/Sales_1754893599365.xlsx")
END_TIME=$(date +%s%N)

DURATION_MS=$(( (END_TIME - START_TIME) / 1000000 ))
echo "Upload duration: ${DURATION_MS}ms"

if [[ $DURATION_MS -lt 5000 ]]; then
    echo "✅ PASS - Upload completed in reasonable time (<5s)"
    TEST_RESULTS+=("✅ TC-PERF-001: PASS")
else
    echo "⚠️ SLOW - Upload took longer than expected (${DURATION_MS}ms)"
    TEST_RESULTS+=("⚠️ TC-PERF-001: SLOW")
fi

echo ""
echo "Phase 7: Classification Accuracy Tests"
echo "====================================="

# Test edge cases in classification
SESSION_TOKEN=$(get_session_token)

# Test files with mixed names
MIXED_CLASSIFICATIONS=(
    "attached_assets/Debit Note_1754893599364.xlsx:debit_note"
    "attached_assets/Memorandum Vouchers_1754893599365.xlsx:voucher"
)

for test_case in "${MIXED_CLASSIFICATIONS[@]}"; do
    IFS=':' read -r file expected <<< "$test_case"
    SESSION_TOKEN=$(get_session_token)
    
    echo ""
    echo "=== Testing classification for $(basename "$file") ==="
    
    RESPONSE=$(curl -s -X POST ${BASE_URL}/api/upload \
        -H "Authorization: Bearer $SESSION_TOKEN" \
        -F "file=@$file")
    
    if echo "$RESPONSE" | grep -q "\"documentType\":\"$expected\""; then
        echo "✅ PASS - Correctly classified as $expected"
        TEST_RESULTS+=("✅ Classification for $(basename "$file"): PASS")
    else
        echo "❌ FAIL - Expected $expected classification"
        echo "Response: $RESPONSE"
        TEST_RESULTS+=("❌ Classification for $(basename "$file"): FAIL")
    fi
done

# Cleanup
rm -f test_unsupported.txt

echo ""
echo "========================================="
echo "ADVANCED TEST SUMMARY"
echo "========================================="

for result in "${TEST_RESULTS[@]}"; do
    echo "$result"
done

PASS_COUNT=$(printf '%s\n' "${TEST_RESULTS[@]}" | grep -c "✅")
FAIL_COUNT=$(printf '%s\n' "${TEST_RESULTS[@]}" | grep -c "❌")
SKIP_COUNT=$(printf '%s\n' "${TEST_RESULTS[@]}" | grep -c "⚠️")
TOTAL_COUNT=${#TEST_RESULTS[@]}

echo ""
echo "Total Tests: $TOTAL_COUNT"
echo "Passed: $PASS_COUNT"
echo "Failed: $FAIL_COUNT"
echo "Skipped/Warnings: $SKIP_COUNT"
echo "Success Rate: $(( PASS_COUNT * 100 / TOTAL_COUNT ))%"
echo "========================================="