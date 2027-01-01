# Third-party notices

## Photographs and research

Individual photographs retain their own licences. `research/media-manifest.json` records each author, source page, original URL, licence code/URL and modification note. The visitor interface shows attribution. Original catalogue photographs and generated display files are excluded from Git and recreated using the media script. Reuse must follow each image's licence, including applicable attribution and share-alike conditions.

Vanished India includes six public-domain scans from Wikimedia Commons in `client/public/vanished/`. The plans are by Wagner & Debes for Baedeker, 1914. See the linked source records for provenance.

| Place | Photograph | City plan |
| --- | --- | --- |
| Delhi | [Chandni Chowk, Jadu Kissen](https://commons.wikimedia.org/wiki/File:Kissen1910.jpg) | [Delhi](https://commons.wikimedia.org/wiki/File:Delhi_(Baedeker,_1914).jpg) |
| Chennai | [Moore Market, India Illustrated, 1905](https://commons.wikimedia.org/wiki/File:The_Moore_Market.jpg). Courtesy of Special Collections, University of Houston Libraries. | [Madras](https://commons.wikimedia.org/wiki/File:Madras_(Baedeker,_1914).jpg) |
| Kolkata | [Old pontoon bridge, photographer unknown](https://commons.wikimedia.org/wiki/File:Old_Pontoon_Bridge.jpg) | [Calcutta](https://commons.wikimedia.org/wiki/File:Calcutta_(Baedeker,_1914).jpg) |

India’s Living Memory links to external interviews published by Sahapedia. The interview credits and links are in `client/src/memory-sources.mjs`. Community contributors give permission to share their stories on Vastukala. Further reuse requires permission from the rights holders.

Historical claims link to their sources through the research dataset and database citations. A reference to a source is not a grant of rights to reproduce its complete text or images.

## Maps and fonts

The local basemap uses public-domain land, lake, and river geometry from Natural Earth’s 1:50m vector release v5.1.2. The bundled GeoJSON retains features around India and rounds coordinates to four decimal places. Monument markers use approximate locations. [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/)

The interface requests Google Fonts with local/system fallbacks. Fonts and external services retain their respective terms and licences.

## Software

Dependencies and resolved versions are recorded in `package.json` and `package-lock.json`. React, Express, PostgreSQL tooling, Leaflet, markercluster, Sharp and other dependencies retain their respective licences. Installing dependencies does not transfer their ownership or remove their licence obligations.

No broad open-source licence has been added for Vastukala project code in this private first version.

## Heritage Change Detection

The photographic studies in `client/public/changes` are resized WebP copies, with selected crops of details. Each
photograph retains its own licence, including share-alike terms where applicable.
See [the dated credits and source links](client/src/change/studies.mjs) for
authors, individual licences and original file pages. Comparisons crop, align
and optionally highlight the images. Credits and licence links accompany them
in the viewer and printed record.

OpenCV.js is distributed by @techstark/opencv-js under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

## Travel planner lodging directory

The January 2027 snapshot in `client/src/nearby-stays.json` is a derived database © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The JSON file is the machine-readable database. Each ref identifies the original OpenStreetMap node, way or relation. For example, append the ref to https://www.openstreetmap.org/ to inspect a listing.

The snapshot uses named tourism features tagged hotel, guest_house, hostel or motel near archive points, queried via Overpass. The list uses feature centres and straight-line distance, deduplicates names per destination and excludes identifiable non-lodging entries. No availability, endorsement or price information is implied.

## Nearby attractions

The January 2027 extract in `client/src/nearby-attractions.json` is a derived database © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The JSON file contains the machine-readable dataset. Each ref is the node, way or relation path at https://www.openstreetmap.org/. Names, categories and centre coordinates come from Overpass results with filtering and selected category corrections. Coverage is selective. Confirm public access and travel routes independently.
