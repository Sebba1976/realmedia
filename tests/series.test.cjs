'use strict';

// Cover ambiguous filenames, remakes and ordering without renaming files or changing episode identities.

const test=require('node:test'),assert=require('node:assert/strict');
const series=require('../series-utils.js');
const {rankCandidates,createSeriesArtwork}=require('../electron/series-artwork.cjs');
const file=(name,path=name)=>({id:path,name,path,group:'series'});

test('common episode filenames and season folders yield the same show identity',()=>{
 const samples=[file('Example.Show.S01E02.mkv'),file('Example_Show_1x03.mkv'),file('Episode 4.mp4','Example Show/Season 2/Episode 4.mp4')];
 const infos=samples.map(series.episodeInfo);
 assert.equal(new Set(infos.map(x=>x.showId)).size,1);
 assert.deepEqual(infos.map(x=>[x.season,x.episode]),[[1,2],[1,3],[2,4]]);
 const named=series.episodeInfo(file('Example.Show.Series.3.Episode.5.mp4'));
 assert.equal(named.showId,infos[0].showId);assert.equal(named.season,3);assert.equal(named.episode,5);
});
test('shows sort by name; seasons and episodes sort numerically, with specials and unknowns retained',()=>{
 const shows=series.shows([file('Zulu.S01E01.mkv'),file('Alpha.S10E10.mkv'),file('Alpha.S02E10.mkv'),file('Alpha.S02E02.mkv'),file('Alpha.S00E01.mkv'),{...file('unknown.mkv','Alpha/unknown.mkv'),seriesTitle:'Alpha',seriesSeason:null}]);
 assert.deepEqual(shows.map(x=>x.name),['Alpha','Zulu']);
 const seasons=series.seasons(shows[0]);
 assert.deepEqual(seasons.map(x=>x.name),['Specials','Series 2','Series 10','Other episodes']);
 assert.deepEqual(series.episodes(seasons[1]).map(x=>x.seriesInfo.episode),[2,10]);
 assert.equal(series.episodeLabel(seasons[1].episodes[0]),'Episode 10');
 assert.equal(series.episodeLabel(file('Alpha.S02E03.The.Arrival.1080p.mkv')),'Episode 3 — The Arrival');
});
test('remakes remain separate, explicit grouping overrides survive and original records are untouched',()=>{
 const first=file('Example.Show.2005.S01E01.mkv'),second=file('Example.Show.2020.S01E01.mkv');
 assert.equal(series.shows([first,second]).length,2);
 const override={...first,seriesTitle:'Correct Show',seriesSeason:3,seriesEpisode:9,seriesYear:2010};
 const info=series.episodeInfo(override);
 assert.equal(info.title,'Correct Show');assert.equal(info.season,3);assert.equal(info.episode,9);
 assert.equal(first.seriesTitle,undefined);
 assert.equal(series.shows([{...first,seriesExcluded:true}]).length,0);
});
test('background controls clamp opacity and honour per-show disabled state',()=>{
 assert.deepEqual(series.background(),{enabled:true,opacity:.12});
 assert.deepEqual(series.background({backgroundEnabled:false,backgroundOpacity:3}),{enabled:false,opacity:1});
 assert.deepEqual(series.background({}, {enabled:false,opacity:.2}),{enabled:false,opacity:.2});
});
test('different release years require selection, while duplicate providers for one show are merged',()=>{
 const candidate=(source,id,year)=>({source,id,title:'Example Show',year,poster:'https://example.org/poster.jpg'});
 assert.equal(rankCandidates('Example Show',null,[candidate('TVmaze',1,'2005'),candidate('TVmaze',2,'2020')]).best,null);
 assert.equal(rankCandidates('Example Show',2020,[candidate('TVmaze',1,'2005'),candidate('TVmaze',2,'2020')]).best.id,2);
 assert.equal(rankCandidates('Example Show',2005,[candidate('TVmaze',1,'2004'),candidate('TVmaze',2,'2005')]).best.id,2);
 const merged=rankCandidates('Example Show',2020,[candidate('TVmaze',2,'2020'),candidate('TMDB',3,'2020')]);
 assert.equal(merged.candidates.length,1);assert.equal(merged.best.source,'TMDB');assert.equal(merged.best.alternate.source,'TVmaze');
});
test('reference identity retains non-Latin titles and original-language aliases',()=>{
 const result=rankCandidates('東京',null,[{source:'TVmaze',id:1,title:'東京',poster:'https://example.org/1.jpg'},{source:'TVmaze',id:2,title:'京都',poster:'https://example.org/2.jpg'}]);
 assert.equal(result.best.id,1);
 const translated=rankCandidates('La Casa de Papel',null,[{source:'TMDB',id:3,title:'Money Heist',aliases:['La Casa de Papel'],poster:'https://example.org/3.jpg'}]);
 assert.equal(translated.best.id,3);
});
test('a failed provider leaves useful alternatives and candidate backgrounds available',async()=>{
 const provider=createSeriesArtwork(async url=>{
  if(String(url).includes('themoviedb'))throw Error('offline');
  if(String(url).endsWith('/images'))return [{type:'background',main:true,resolutions:{original:{url:'https://static.tvmaze.com/backdrop.jpg'}}}];
  if(String(url).endsWith('/seasons'))return [{number:2,image:{medium:'https://static.tvmaze.com/season2.jpg'}}];
  return [{show:{id:42,name:'Example Show',premiered:'2020-01-01',image:{medium:'https://static.tvmaze.com/poster.jpg'}}}];
 });
 const result=await provider.search({title:'Example Show',year:2020,tmdbKey:'test'});
 assert.equal(result.best.source,'TVmaze');assert.equal(result.warnings.length,1);
 const details=await provider.details({source:'TVmaze',id:42});assert.match(details.backdrop,/backdrop/);assert.match(details.seasons['2'],/season2/);
 await assert.rejects(provider.details({source:'TVmaze',id:'42/../secrets'}),/Invalid/);
});
