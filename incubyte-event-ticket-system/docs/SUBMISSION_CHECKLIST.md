# Submission checklist

1. Run tests and both production builds.
2. Launch backend and frontend; verify the user and admin flows in a browser.
3. Capture real screenshots and add them to `screenshots/`.
4. Add complete original AI chat export(s) to `prompts/` (not a summary or reconstructed transcript).
5. Check `.env` and database files are not staged.
6. Initialise a fresh Git repository, commit the finished project and push to a new public GitHub repository, or create a Git bundle.

Example:

```bash
git init
git add .
git status
git commit -m "feat: deliver event ticket booking system" -m "Implement authenticated event discovery, administration, booking, cancellation, tests and documentation." -m "Co-authored-by: ChatGPT <AI@users.noreply.github.com>"
git branch -M main
git remote add origin https://github.com/phogatsahil98/-Incubyte_Hiring_Assesment_With_AI.git
git push -u origin main
```

For a private Git bundle after all work is committed:

```bash
git bundle create Sahil-Phogat-Event-Ticket-System.bundle --all
git bundle verify Sahil-Phogat-Event-Ticket-System.bundle
```



