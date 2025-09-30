#!/bin/bash
# Database Setup Script for Servitor Platform
# This script sets up PostgreSQL and TimescaleDB for development

echo "🗄️  Servitor Database Setup"
echo "=========================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

# Check if PostgreSQL is installed
check_postgres() {
    if command -v psql &> /dev/null; then
        print_success "PostgreSQL is installed"
        return 0
    else
        print_error "PostgreSQL is not installed"
        echo ""
        echo "Please install PostgreSQL:"
        echo "  macOS: brew install postgresql"
        echo "  Ubuntu: sudo apt-get install postgresql postgresql-contrib"
        echo "  Windows: Download from https://www.postgresql.org/download/"
        return 1
    fi
}

# Check if PostgreSQL service is running
check_postgres_service() {
    if pg_isready &> /dev/null; then
        print_success "PostgreSQL service is running"
        return 0
    else
        print_warning "PostgreSQL service is not running"
        echo "Starting PostgreSQL service..."
        
        # Try to start PostgreSQL (macOS with Homebrew)
        if command -v brew &> /dev/null; then
            brew services start postgresql
        else
            echo "Please start PostgreSQL manually:"
            echo "  macOS: brew services start postgresql"
            echo "  Ubuntu: sudo systemctl start postgresql"
            echo "  Windows: Start PostgreSQL service from Services"
        fi
        
        # Wait a moment and check again
        sleep 3
        if pg_isready &> /dev/null; then
            print_success "PostgreSQL service started successfully"
            return 0
        else
            print_error "Failed to start PostgreSQL service"
            return 1
        fi
    fi
}

# Create database user
create_user() {
    local username=$1
    local password=$2
    
    print_status "Creating database user: $username"
    
    # Check if user already exists
    if psql -U postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='$username'" | grep -q 1; then
        print_warning "User $username already exists"
        return 0
    fi
    
    # Create user
    if psql -U postgres -c "CREATE USER $username WITH PASSWORD '$password' CREATEDB;" &> /dev/null; then
        print_success "User $username created successfully"
        return 0
    else
        print_error "Failed to create user $username"
        echo "Trying with current user..."
        
        # Try with current user (for local development)
        if createuser -s "$username" &> /dev/null; then
            print_success "User $username created with current user privileges"
            return 0
        else
            print_error "Failed to create user $username with current user"
            return 1
        fi
    fi
}

# Create database
create_database() {
    local dbname=$1
    local owner=$2
    
    print_status "Creating database: $dbname"
    
    # Check if database already exists
    if psql -U "$owner" -lqt | cut -d \| -f 1 | grep -qw "$dbname"; then
        print_warning "Database $dbname already exists"
        return 0
    fi
    
    # Create database
    if createdb -U "$owner" "$dbname"; then
        print_success "Database $dbname created successfully"
        return 0
    else
        print_error "Failed to create database $dbname"
        return 1
    fi
}

# Run database migrations
run_migrations() {
    local dbname=$1
    local username=$2
    
    print_status "Running database migrations for $dbname"
    
    # Check if migrations directory exists
    if [ ! -d "database/migrations" ]; then
        print_warning "No migrations directory found"
        return 0
    fi
    
    # Run each migration file
    for migration in database/migrations/*.sql; do
        if [ -f "$migration" ]; then
            migration_name=$(basename "$migration")
            print_status "Running migration: $migration_name"
            
            if psql -U "$username" -d "$dbname" -f "$migration" &> /dev/null; then
                print_success "Migration $migration_name completed"
            else
                print_error "Migration $migration_name failed"
                return 1
            fi
        fi
    done
    
    return 0
}

# Install TimescaleDB extension
install_timescale() {
    local dbname=$1
    local username=$2
    
    print_status "Installing TimescaleDB extension in $dbname"
    
    if psql -U "$username" -d "$dbname" -c "CREATE EXTENSION IF NOT EXISTS timescaledb;" &> /dev/null; then
        print_success "TimescaleDB extension installed"
        return 0
    else
        print_warning "Failed to install TimescaleDB extension (this is optional)"
        return 0
    fi
}

# Main setup function
setup_database() {
    local env=${1:-development}
    
    print_status "Setting up databases for $env environment"
    
    # Database configuration
    if [ "$env" = "production" ]; then
        DB_USER="servitor_prod"
        DB_PASSWORD="$(openssl rand -base64 32)"
        MAIN_DB="servitor_prod"
        METRICS_DB="servitor_metrics_prod"
    elif [ "$env" = "test" ]; then
        DB_USER="servitor_test"
        DB_PASSWORD="servitor_test_password"
        MAIN_DB="servitor_test"
        METRICS_DB="servitor_metrics_test"
    else
        DB_USER="servitor"
        DB_PASSWORD="servitor_dev_password"
        MAIN_DB="servitor_dev"
        METRICS_DB="servitor_metrics_dev"
    fi
    
    echo ""
    echo "Database Configuration:"
    echo "======================"
    echo "Environment: $env"
    echo "User: $DB_USER"
    echo "Main Database: $MAIN_DB"
    echo "Metrics Database: $METRICS_DB"
    echo ""
    
    # Create user
    if ! create_user "$DB_USER" "$DB_PASSWORD"; then
        return 1
    fi
    
    # Create main database
    if ! create_database "$MAIN_DB" "$DB_USER"; then
        return 1
    fi
    
    # Create metrics database
    if ! create_database "$METRICS_DB" "$DB_USER"; then
        return 1
    fi
    
    # Install TimescaleDB in metrics database
    install_timescale "$METRICS_DB" "$DB_USER"
    
    # Run migrations
    if ! run_migrations "$MAIN_DB" "$DB_USER"; then
        return 1
    fi
    
    # Create .env file if it doesn't exist
    create_env_file "$env" "$DB_USER" "$DB_PASSWORD" "$MAIN_DB" "$METRICS_DB"
    
    print_success "Database setup completed successfully!"
    return 0
}

# Create environment file
create_env_file() {
    local env=$1
    local user=$2
    local password=$3
    local main_db=$4
    local metrics_db=$5
    
    local env_file="backend/api-management/.env"
    
    if [ "$env" = "test" ]; then
        env_file="backend/api-management/.env.test"
    fi
    
    if [ -f "$env_file" ]; then
        print_warning "Environment file $env_file already exists"
        return 0
    fi
    
    print_status "Creating environment file: $env_file"
    
    cat > "$env_file" << EOF
# Database Configuration - Generated by setup-db.sh
NODE_ENV=$env
PORT=4010

# JWT Configuration
JWT_ACCESS_SECRET=$(openssl rand -base64 32)
JWT_REFRESH_SECRET=$(openssl rand -base64 32)
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=$main_db
DB_USER=$user
DB_PASSWORD=$password
DB_SSL=false
DB_MAX_CONNECTIONS=20

# TimescaleDB Configuration
TIMESCALE_HOST=localhost
TIMESCALE_PORT=5432
TIMESCALE_DB=$metrics_db
TIMESCALE_USER=$user
TIMESCALE_PASSWORD=$password
TIMESCALE_SSL=false
TIMESCALE_MAX_CONNECTIONS=15

# Email Configuration
FROM_EMAIL=noreply@servitor.dev
FRONTEND_URL=http://localhost:3000
EOF
    
    print_success "Environment file created: $env_file"
}

# Main execution
main() {
    local environment=${1:-development}
    
    # Validate environment
    if [[ ! "$environment" =~ ^(development|test|production)$ ]]; then
        print_error "Invalid environment. Use: development, test, or production"
        exit 1
    fi
    
    # Check prerequisites
    if ! check_postgres; then
        exit 1
    fi
    
    if ! check_postgres_service; then
        exit 1
    fi
    
    # Setup database
    if setup_database "$environment"; then
        echo ""
        print_success "🎉 Database setup completed successfully!"
        echo ""
        echo "Next steps:"
        echo "1. Start the API service: cd backend/api-management && npm run dev"
        echo "2. Run tests: npm test"
        echo "3. Check the API docs: http://localhost:4010/api-docs"
    else
        print_error "Database setup failed"
        exit 1
    fi
}

# Show help
show_help() {
    echo "Usage: $0 [environment]"
    echo ""
    echo "Environments:"
    echo "  development  - Set up development databases (default)"
    echo "  test         - Set up test databases"
    echo "  production   - Set up production databases"
    echo ""
    echo "Examples:"
    echo "  $0                    # Setup development environment"
    echo "  $0 development        # Setup development environment"
    echo "  $0 test              # Setup test environment"
    echo "  $0 production        # Setup production environment"
}

# Handle command line arguments
if [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
    show_help
    exit 0
fi

main "$@"