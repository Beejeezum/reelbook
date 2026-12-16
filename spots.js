const spots = [
{
name:"Red Reef Park West",lat:26.3625,lng:-80.0708,water:"Saltwater",
access:"Intracoastal bank • 1371 N Ocean Blvd, Boca. 8 am to sunset. Metered parking west of A1A. Try a weekday at opening. A local parent reports busy beach weekends.",
where:"Start on the park side of the seawall, well clear of walkers. Let moving water take shrimp along the wall toward shade. If it sweeps away too fast, find a pocket of slower water.",
target:"Mangrove snapper",
rig:"10 lb braid, 20 lb leader, #1 non-stainless inline circle hook. Drift a small shrimp with no weight, adding one split shot only if needed.",
fallback:"Thawed shrimp pieces on the same hook work as a low-cost test. No shrimp? Bounce a 2-inch soft plastic on a 1/8 oz jig.",
source:"https://www.myboca.us/2885/Red-Reef-Park-West",report:"https://www.reddit.com/r/BocaRaton/comments/1nr45c2/"
},
{
name:"Burt Aaronson South County",lat:26.3749,lng:-80.2364,water:"Freshwater",
access:"West Boca • County-listed bank fishing. The pin is near the Sunset Lake ramp. Walk to a permitted open bank away from launches and events. Check posted limits.",
where:"For more breathing room, try a weekday morning away from the sports fields. From dry ground, fish parallel to the first patch of weeds. Try three gaps before changing bait.",
target:"Bluegill and sunfish",
rig:"6 lb mono, #8 hook, small float and one tiny split shot. Start a worm piece 18 inches below the float, then adjust until just above weeds.",
fallback:"Pinch a pea-sized bread ball on the hook. If you have no float, use a tiny split shot and watch the line for movement.",
source:"https://discover.pbc.gov/parks/amenities/fishing.aspx",report:"https://www.reddit.com/r/BocaRaton/comments/1nr45c2/"
},
{
name:"Lake Ida West Park",lat:26.4795,lng:-80.0841,water:"Freshwater",
access:"West bank • 1455 Lake Ida Rd, Delray Beach. Sunrise to sunset. Both bank and pier fishing are listed. Pin near boat ramp.",
where:"Skip the ramp and pier. Walk the public west bank and look for a shaded opening beside shoreline vegetation. Try warm daylight for peacocks. Cast parallel to the bank before trying deeper water.",
target:"Butterfly peacock bass",
rig:"10 lb mono, #1 light circle hook, no sinker. Gently lob a small live shiner. A Lake Ida kayak angler reported success with 3–4 inch shiners, not a specific bank.",
fallback:"Try a 2–3 inch minnow lure with short quick twitches. If you only have worms, switch to a #8 hook under a float and target sunfish.",
source:"https://discover.pbc.gov/parks/locations/lake-ida-west.aspx",report:"https://spacefish.com/byte/kayak-fishing-report-south-florida-special-lake-ida/"
},
{
name:"Caloosa Park",lat:26.4931,lng:-80.0841,water:"Freshwater",
access:"Stocked lake • 1300 SW 35th Ave, Boynton Beach. Sunrise to sunset. Check FWC fish management area rules. Try a weekday before sports practices.",
where:"Pick a flat, clear bank with room behind you. Fish the border between open water and shoreline cover, away from foot traffic. Watch for ripples and small fish dimpling the surface.",
target:"Bluegill and sunfish",
rig:"4–6 lb mono, #8 hook and a small float. Hang a piece of worm 12–24 inches down with one tiny split shot.",
fallback:"Try a tiny bread ball on the same rig or slowly swim a 1/32 oz tube jig just off the bank.",
source:"https://discover.pbc.gov/parks/locations/Caloosa.aspx",report:"https://myfwc.com/fishing/freshwater/regulations/fish-management-areas/"
},
{
name:"South Inlet Park",lat:26.3353,lng:-80.072,water:"Saltwater",
access:"Surf • 1100 S Ocean Blvd, Boca. Beach park sunrise to sunset. Fish only outside guarded swimming areas. Skip the rocks, boat channel and rough surf.",
where:"On the sandy beach south of the jetty, look for a darker trough just inside the first breaking waves. Try a short cast there on a rising tide before trying beyond the breakers.",
target:"Florida pompano",
rig:"15 lb braid, 20 lb mono leader, #1 inline circle hook and sand flea. Try a 1 oz pyramid sinker if your rod is rated for it. Move if waves drag the rig.",
fallback:"A small piece of peeled frozen shrimp is an easy substitute. In calm conditions try hopping a 1/4 oz pompano jig without a sinker.",
source:"https://discover.pbc.gov/parks/amenities/fishing.aspx",report:"https://www.reddit.com/r/BocaRaton/comments/1nr45c2/"
},
{
name:"James A. Rutherford Park",lat:26.3669,lng:-80.0757,water:"Saltwater",
access:"Intracoastal pier • 600 NE 24th St, Boca. 8 am to sunset. Use the fishing pier, away from the kayak launch.",
where:"Start on the side facing the incoming flow. Drop close to the first shaded piling and drift past it, then try the slower side. Keep the bait out of boat traffic.",
target:"Mangrove snapper",
rig:"10–15 lb braid, 20 lb leader, #1 non-stainless inline circle hook and a small shrimp. Start unweighted, adding a split shot if needed.",
fallback:"Use a strip of thawed squid or a 1/8 oz shrimp imitation. Fish a little higher if the bottom keeps snagging.",
source:"https://myboca.us/2866/James-A-Rutherford-Park"
},
{
name:"Deerfield Beach International Pier",lat:26.3164,lng:-80.0755,water:"Saltwater",
access:"Ocean pier • 200 NE 21st Ave. City lists 6 am to 11 pm, $4 fishing. Check holiday notices, rentals and open sections before leaving.",
where:"Start on the inner third where fishing is allowed, above the darker sand trough between breakers. Lower straight down near the sand, away from swimmers and other lines. No need to walk to the tip.",
target:"Florida pompano",
rig:"15 lb line, 20 lb leader, #1 inline circle hook, sand flea and 1 oz sinker within rod rating. Ask staff about current pier rules before rigging.",
fallback:"Use small thawed shrimp pieces. If you only have lures, lift and drop a 1/4 oz pompano jig over the sand where allowed.",
source:"https://www.deerfield-beach.com/1420/International-Fishing-Pier",report:"https://www.deerfield-beach.com/1737/Fish-Guide"
}
];
spots.splice(5,0,{name:'Golden Fig Park',lat:26.35623,lng:-80.09778,water:'Canal',access:'600 NW 7th Street, Boca • 8 am to sunset. City lists fishing. Plan to walk or bike. Check water conditions and the applicable rules before fishing.',target:'Small bank fish • scout first',where:'Look from the public bank for baitfish holding where shade meets light. If present, make short drifts across that seam. Salinity and species here are unconfirmed. Skip private edges and steep drops.',rig:'6–8 lb mono, #6 hook, small float and one tiny split shot. Try a worm piece 12 inches down.',fallback:'Use a small piece of thawed shrimp, or swim a 1/16 oz soft plastic parallel to the edge.',source:'https://myboca.us/facilities/facility/details/J-Patrick-Lynch-Golden-Fig-Park-32'})
spots[3].access+=' Release all black bass immediately. Panfish limit 20. Release bluegill and redear under 8″ total. Channel catfish limit 6.'
