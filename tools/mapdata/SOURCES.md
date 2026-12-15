# Map data sources

- terrarium3.png: elevation and sea depth from the AWS Terrain Tiles open dataset (Mapzen terrarium format, zoom 3), https://registry.opendata.aws/terrain-tiles/ . Includes data from SRTM, GMTED2010, ETOPO1 and others; see the dataset's attribution page.
- earth_atmos_2048.jpg: NASA Blue Marble based texture as shipped in the three.js examples (github.com/mrdoob/three.js), used only to tell lush, dry and icy land apart.

`python3 tools/bake-earth.py` turns these into site/earth.js (biome + height per 0.5 degree cell).
