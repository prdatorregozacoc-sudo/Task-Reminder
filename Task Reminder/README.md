# EventFlow

Static event management website with login, dashboard navigation, CRUD flows, validation, localStorage persistence, and responsive glassmorphism UI.

## Open locally

Open `index.html` in any browser.

## Deploy as a link

### 1. Netlify

1. Go to Netlify and choose **Add new site**.
2. Drag and drop the `Task Reminder` folder, or connect a Git repository.
3. Netlify will give you a public URL.

### 2. GitHub Pages

1. Push this folder to a GitHub repository.
2. In repository settings, enable **Pages**.
3. Set the source to the root branch and root folder.
4. GitHub will generate a public Pages URL.

### 3. Vercel

1. Import the repository into Vercel.
2. Keep the framework preset as static / other.
3. Deploy and use the generated URL.

## Single-file build

If you want one uploadable HTML file, run:

```powershell
.\build-single-file.ps1
```

This creates `eventflow-single.html` with CSS and JavaScript embedded inline.

## Demo login

- Username: `admin`
- Password: `Admin@123`
