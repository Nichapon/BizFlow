# BizFlow Inventory

ASP.NET Core API + React frontend for multi-company inventory.

## Structure

- `src/BizFlow-Api` - ASP.NET Core API, EF Core SQL Server, DB name `BizFlow`
- `src/BizFlow-Web` - React/Vite frontend

## Default Login

- User: `admin`
- Password: `admin123`

If the user has access to more than one company, login returns a company selection list before entering the app.

## Run

```powershell
dotnet run --project src\BizFlow-Api\BizFlow-Api.csproj
cd src\BizFlow-Web
npm install
npm run dev
```

API default URL: `https://localhost:7111` or `http://localhost:5111`.
