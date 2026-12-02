'use strict';

// CI embeds the release repository and source commit; no publishing token enters the application.

const {githubSource}=require('../electron/app-updates.cjs');
const repository=process.env.UPDATES_REPOSITORY||process.env.GITHUB_REPOSITORY;
if(!repository)throw Error('Set UPDATES_REPOSITORY to owner/repository before building a release');
const source=githubSource('https://github.com/'+repository);
const commit=/^[a-f0-9]{40}$/i.test(process.env.GITHUB_SHA||'')?process.env.GITHUB_SHA:'';
module.exports={publish:[{provider:'github',owner:source.owner,repo:source.repo,releaseType:'draft'}],extraMetadata:{updateSource:{repository:source.repository,commit}}};
