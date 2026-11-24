This folder can contain a private `tmdb.json` with an `apiKey` string.

That JSON file is ignored by Git and copied into local Windows builds as `resources/defaults/tmdb.json`. The app applies it once when no key has been configured. Existing custom keys and an explicitly cleared key are preserved. Change the active key in Menu → Appearance & colours.

Do not add the private JSON to commits. A distributed build containing a default key necessarily contains that key in its resources. JSON library exports omit the active key. A clean checkout without the private file can still build; users can enter their own key in settings.
