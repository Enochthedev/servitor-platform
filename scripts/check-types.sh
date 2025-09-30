#!/bin/bash
# TypeScript Error Checking Script for Servitor Platform
# This script provides detailed error analysis and debugging information

echo "🔍 Servitor Platform TypeScript Error Checker"
echo "============================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_module() {
    echo -e "${PURPLE}[MODULE]${NC} $1"
}

# Check if we're in the root directory
if [ ! -f "package.json" ]; then
    print_error "Please run this script from the project root directory"
    exit 1
fi

# Check if TypeScript is available
if ! command -v npx &> /dev/null; then
    print_error "npx not found. Please install Node.js and npm."
    exit 1
fi

# Function to check TypeScript in a specific module
check_module() {
    local module_path=$1
    local module_name=$2
    
    if [ ! -d "$module_path" ]; then
        print_warning "Module $module_name not found at $module_path"
        return 0
    fi
    
    if [ ! -f "$module_path/tsconfig.json" ]; then
        print_warning "No tsconfig.json found in $module_name"
        return 0
    fi
    
    print_module "Checking $module_name..."
    
    # Create temporary file for errors
    ERROR_FILE=$(mktemp)
    
    # Run TypeScript check
    cd "$module_path"
    npx tsc --noEmit --skipLibCheck 2>&1 | tee "$ERROR_FILE"
    ERROR_EXIT_CODE=${PIPESTATUS[0]}
    cd - > /dev/null
    
    if [ $ERROR_EXIT_CODE -eq 0 ]; then
        print_success "✅ $module_name: No TypeScript errors found!"
        rm "$ERROR_FILE"
        return 0
    else
        # Count errors
        TOTAL_ERRORS=$(grep -c "error TS" "$ERROR_FILE" || echo "0")
        print_error "❌ $module_name: $TOTAL_ERRORS TypeScript errors found"
        
        # Show top 5 errors
        echo "Top errors in $module_name:"
        grep "error TS" "$ERROR_FILE" | head -5
        echo ""
        
        # Save detailed report
        REPORT_FILE="typescript-errors-$module_name-$(date +%Y%m%d-%H%M%S).log"
        cp "$ERROR_FILE" "$REPORT_FILE"
        print_status "Detailed report saved to: $REPORT_FILE"
        
        rm "$ERROR_FILE"
        return 1
    fi
}

# Function to analyze errors across all modules
analyze_errors() {
    print_status "Analyzing common error patterns..."
    
    # Find all error log files
    ERROR_LOGS=$(find . -name "typescript-errors-*.log" -mtime -1 2>/dev/null)
    
    if [ -z "$ERROR_LOGS" ]; then
        return 0
    fi
    
    echo ""
    echo "📊 Error Analysis Across All Modules:"
    echo "====================================="
    
    # Combine all error logs
    COMBINED_ERRORS=$(mktemp)
    cat $ERROR_LOGS > "$COMBINED_ERRORS" 2>/dev/null
    
    # Count error types
    MISSING_MODULES=$(grep -c "Cannot find module" "$COMBINED_ERRORS" || echo "0")
    TYPE_ERRORS=$(grep -c "is not assignable to" "$COMBINED_ERRORS" || echo "0")
    PROPERTY_ERRORS=$(grep -c "does not exist on type" "$COMBINED_ERRORS" || echo "0")
    DUPLICATE_ERRORS=$(grep -c "Duplicate identifier" "$COMBINED_ERRORS" || echo "0")
    
    echo "Missing Modules: $MISSING_MODULES"
    echo "Type Assignment Errors: $TYPE_ERRORS"
    echo "Property Errors: $PROPERTY_ERRORS"
    echo "Duplicate Identifier Errors: $DUPLICATE_ERRORS"
    
    # Show suggestions
    echo ""
    echo "💡 Global Suggestions:"
    echo "====================="
    
    if [ "$MISSING_MODULES" -gt 0 ]; then
        echo "• Run 'npm install' in affected modules"
        echo "• Check path aliases in tsconfig.json"
    fi
    
    if [ "$TYPE_ERRORS" -gt 0 ]; then
        echo "• Review shared type definitions"
        echo "• Check enum value consistency across modules"
    fi
    
    if [ "$PROPERTY_ERRORS" -gt 0 ]; then
        echo "• Ensure database models are up to date"
        echo "• Check interface definitions in shared types"
    fi
    
    rm "$COMBINED_ERRORS"
}

# Main execution
TOTAL_MODULES=0
FAILED_MODULES=0

# Define modules to check
MODULES=(
    "backend/api-management:API Management Service"
    "database:Database Layer"
)

# Check if specific module is requested
if [ $# -eq 1 ]; then
    MODULE_PATH=$1
    if [ -d "$MODULE_PATH" ]; then
        MODULE_NAME=$(basename "$MODULE_PATH")
        print_status "Checking specific module: $MODULE_NAME"
        check_module "$MODULE_PATH" "$MODULE_NAME"
        exit $?
    else
        print_error "Module path '$MODULE_PATH' not found"
        exit 1
    fi
fi

# Check all modules
print_status "Checking all TypeScript modules..."
echo ""

for module_entry in "${MODULES[@]}"; do
    module_path="${module_entry%%:*}"
    module_name="${module_entry##*:}"

    TOTAL_MODULES=$((TOTAL_MODULES + 1))
    
    if ! check_module "$module_path" "$module_name"; then
        FAILED_MODULES=$((FAILED_MODULES + 1))
    fi
    echo ""
done

# Summary
echo "🏁 Summary:"
echo "==========="
echo "Total Modules Checked: $TOTAL_MODULES"
echo "Modules with Errors: $FAILED_MODULES"
echo "Modules Passing: $((TOTAL_MODULES - FAILED_MODULES))"

if [ $FAILED_MODULES -eq 0 ]; then
    print_success "🎉 All modules are TypeScript error-free!"
else
    print_error "⚠️  $FAILED_MODULES module(s) have TypeScript errors"
    analyze_errors
fi

echo ""
echo "🔧 Quick Commands:"
echo "=================="
echo "Check specific module: ./scripts/check-types.sh backend/api-management"
echo "Install dependencies: npm run install:all"
echo "Clean and rebuild: npm run clean && npm run build:all"

exit $FAILED_MODULES