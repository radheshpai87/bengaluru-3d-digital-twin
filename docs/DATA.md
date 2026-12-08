# Data you can add by hand

Some open data can only be downloaded by a person in a browser. This page says where each file is, what to click, where to put it and what it adds.

Put everything in the folder `data/manual` inside the project. Create it if it is not there:

```bash
mkdir -p data/manual
```

Nothing in that folder goes to GitHub.

## 1. Sewer pipes under the city (ready to use)

Adds BWSSB's sewer lines to the Underground plate, below the drains and metro tunnels.

1. Open <https://data.opencity.in/dataset/bwssb-sewerage-line-maps-for-bengaluru>.
2. Find the three resources called **Detailed Map**. They are split by pipe size: up to 150 mm, 150 to 300 mm, and 300 mm and above.
3. Open each one and press **Download**. One of them is about 44 MB.
4. Move the three files into `data/manual`. Each file name must contain the word `sewer` and end in `.kml`. Rename it if it does not:
   ```bash
   mv ~/Downloads/*sewer*.kml data/manual/
   ls data/manual
   ```
5. Build the underground map. This takes a few minutes the first time:
   ```bash
   ./scripts/pipeline/run.sh sewers
   ```
6. Send it to the server:
   ```bash
   ./scripts/deploy.sh my-server 3012
   ```

Open any site, press Explode and choose the Underground plate. Depths are typical values, because the files give sizes and not depths.

## 2. Stormwater drains, 2022

Would replace the drains we use now, whose licence is not stated, with a public-domain set that also has the small tertiary drains.

1. Open <https://data.opencity.in/dataset/bengaluru-stormwater-drains-maps>.
2. Download **Bengaluru Stormwater Drains Map 2022**, or the separate **Primary**, **Secondary** and **Tertiary** maps. Choose the KML files, not the PDFs.
3. Put them in `data/manual`. Keep the word `drain` in each name.

The import step for these still has to be written. It needs the real files to be checked against.

## 3. Water supply lines

Would show the water mains beside the sewers.

1. Open <https://data.opencity.in/dataset/bwssb-water-supply-lines-map-of-bengaluru>.
2. Download the KML files.
3. Put them in `data/manual`. Keep the word `water` in each name.

The import step for these still has to be written too.

## 4. Zoning regulations (floor area and parking tables)

Would let the app fill in the permitted floor area ratio by land use and road width, and use the master plan's own parking table. Today you type the ratio yourself.

1. Try <https://bdabangalore.org>, under Town Planning, Revised Master Plan 2015, **Zoning Regulations**. The BBMP town planning pages have the same document.
2. Download the full PDF, and the amendment of 5 January 2026 if it is listed.
3. Save them in `data/manual` as `zoning-2015.pdf` and `zoning-amendment-2026.pdf`.

## 5. Permission for the drain, lake and ward data

The lakes, lost lakes, drains and wards come from MOD Foundation's *Building a Resilient Bengaluru*. No licence is stated, so ask before the site is widely shared. You can send this:

> Hello, I run Naksha 3D (your address here), a free 3D map of Bengaluru for planners and architects. It uses the drain, lake, lost lake and ward layers you published for "Building a Resilient Bengaluru", with credit to MOD Foundation on every page. Could you confirm that this use is allowed, and under which licence? I am happy to change the credit or remove a layer if you prefer.

Keep the answer in `data/manual/permissions`.

## 6. Things nobody publishes openly

These would need a formal request. A Right to Information application at <https://rtionline.karnataka.gov.in> costs a small fee and is answered in about 30 days.

| What | Ask | Adds |
| --- | --- | --- |
| Signal timings and junction counts | Bengaluru Traffic Police, or the Directorate of Urban Land Transport | Real queues in place of simulated ones |
| Sewer and drain depths | BWSSB, and the corporation's stormwater drain department | True depths underground |
| Building heights from sanctioned plans | The corporation's town planning section | Exact heights in place of satellite estimates |
