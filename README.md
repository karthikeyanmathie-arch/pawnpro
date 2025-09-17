# PawnPro Frontend

A modern React.js frontend application for a comprehensive pawn shop management system.

## 🚀 Features

- **Customer Management** - Complete customer registration and profile management
- **Pledge Management** - Create, edit, and track jewelry pledges
- **Payment Processing** - Handle pledge payments with multiple payment methods
- **Gold/Silver Rates** - Real-time precious metal rate management
- **Jewelry Management** - Manage jewelry types, designs, and conditions
- **Scheme Management** - Configure and manage pledge schemes
- **User Management** - Role-based user access and permissions
- **Bank Integration** - Bank reference tracking for payments
- **Toast Notifications** - User-friendly success/error notifications
- **Responsive Design** - Modern UI with Tailwind CSS

## 🛠️ Technology Stack

- **Frontend**: React.js with TypeScript
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **API Client**: Axios
- **State Management**: React Hooks
- **UI Components**: Custom components with modern design

## 📦 Installation

**Prerequisites:** Node.js 16+ and npm

1. Clone the repository:
   ```bash
   git clone https://github.com/karthikeyanmathie-arch/pawnpro.git
   cd pawnpro
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173`

## 🏗️ Project Structure

```
src/
├── components/          # Reusable UI components
├── views/              # Page components
├── contexts/           # React contexts
├── constants/          # Application constants
├── layouts/            # Layout components
├── mock/               # Mock data
├── types.ts           # TypeScript type definitions
├── apiClient.ts       # API client configuration
└── config.ts          # Application configuration
```

## 🔧 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## 🌟 Key Components

- **PledgePayment** - Enhanced payment form with validation
- **PledgePaymentList** - Payment history with filtering and pagination
- **SearchableSelect** - Debounced customer search functionality
- **Toast System** - Global notification management
- **CRUD Components** - Reusable data management interfaces

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is proprietary software for PawnPro management system.

## 👨‍💻 Developer

**Karthikeyan**  
Email: karthikeyanmathie@gmail.com
