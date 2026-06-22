# SkillHub

SkillHub is a comprehensive Assessment and Intelligence Platform designed to manage skills, categories, levels, and user tests seamlessly.

## 🚀 Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, PostCSS, Framer Motion (for animations)
- **Icons**: Lucide React
- **Backend / Database**: Firebase (Firestore, Authentication, Hosting)
- **State Management**: React Hooks (Context API)
- **PWA Capabilities**: Vite PWA Plugin (Offline support, Push Notifications)
- **Internationalization**: i18next

## 📂 Architecture Overview

The application follows a structured, modular design pattern:
- `/src/components`: Reusable UI components (buttons, modals, tables, forms).
- `/src/pages`: Top-level page views mapping to specific routes.
- `/src/lib`: Core configurations (Firebase init) and utility functions.
- `/src/hooks`: Custom React hooks for abstracted business logic.
- `/src/types`: TypeScript model definitions.
- `/src/i18n`: Internationalization dictionaries for multi-language support.

## 🛠️ Setup & Installation

### Prerequisites
- Node.js (v18 or higher recommended)
- A Google Firebase account

### 1. Clone the repository
```bash
git clone https://github.com/your-username/skillhub.git
cd skillhub
```

### 2. Install dependencies
```bash
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory and add your Firebase configuration variables. See `.env.example` for the required structure.

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 4. Start the development server
```bash
npm run dev
```

## 🔐 Firebase Setup
1. Create a new Firebase project.
2. Enable **Firestore Database** and **Authentication** (Email/Password).
3. Import the initial schemas or define your Firestore Rules according to `firestore.rules`.
4. Run `npm run deploy` to publish if hosting on Firebase.

## 🤝 Contributing
Contributions, issues, and feature requests are welcome!

## 📄 License
This project is licensed under the MIT License - see the LICENSE file for details.
