# Third-party notices

[LICENSE](LICENSE) covers the source code of Mapagaio. This file lists what other people made that the game carries or shows, with the licenses it comes under.

## The map

**Data:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/). The coordinates in the video catalogue were looked up in OpenStreetMap too. Shaded relief is from [Natural Earth](https://www.naturalearthdata.com/), in the public domain.

**Tiles, icons and lettering:** served by [OpenFreeMap](https://openfreemap.org), in the schema of [OpenMapTiles](https://openmaptiles.org/) (© MapTiler.com and OpenMapTiles contributors; code BSD-3-Clause, design [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The icons derive from [Maki](https://github.com/mapbox/maki) (CC0 1.0), and the lettering is Noto Sans (SIL Open Font License 1.1). None of these files is in this repository.

**Style:** [public/map/style.json](public/map/style.json) is a changed copy of the Liberty style of OpenFreeMap: other colors, and fewer layers. It comes from this line of works:

| Work                                                                           | License                                                                             | Made by                                                                                  |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [OpenFreeMap styles](https://github.com/hyperknot/openfreemap-styles), Liberty | MIT                                                                                 | Copyright (c) 2023 Zsolt Ero                                                             |
| [OSM Liberty](https://github.com/maputnik/osm-liberty)                         | Code BSD-3-Clause, design [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | The OSM Liberty contributors                                                             |
| [OSM Bright](https://github.com/openmaptiles/osm-bright-gl-style)              | Code BSD-3-Clause, design [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Copyright (c) 2024, MapTiler.com & OpenMapTiles contributors. Copyright (c) 2014, Mapbox |
| [Mapbox Open Styles](https://github.com/mapbox/mapbox-gl-styles)               | Code BSD-3-Clause, design [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Copyright (c) 2014, Mapbox, all rights reserved                                          |

## Fonts

All are under the SIL Open Font License 1.1. The full text is next to each font. The IBM Plex Sans files are exactly those that Google Fonts serves, which matters because its name is reserved for unmodified copies.

| Font           | Copyright                                                                                      | License                                                       |
| -------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Chakra Petch   | Copyright 2018 The Chakra Petch Project Authors (https://github.com/m4rc1e/Chakra-Petch.git)   | [chakra-petch-OFL.txt](public/fonts/chakra-petch-OFL.txt)     |
| IBM Plex Sans  | Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"                                      | [ibm-plex-sans-OFL.txt](public/fonts/ibm-plex-sans-OFL.txt)   |
| JetBrains Mono | Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono) | [jetbrains-mono-OFL.txt](public/fonts/jetbrains-mono-OFL.txt) |

## Libraries

What a build carries, in the browser or on the server. The components in `src/client/shared/components/ui` started as copies from [shadcn/ui](https://ui.shadcn.com).

| Library                                                                                          | License            | Copyright                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [@base-ui/react](https://www.npmjs.com/package/@base-ui/react)                                   | MIT                | Copyright (c) 2019 Material-UI SAS                                                                                                                                                                                                                                                        |
| [@base-ui/utils](https://www.npmjs.com/package/@base-ui/utils)                                   | MIT                | Copyright (c) 2019 Material-UI SAS                                                                                                                                                                                                                                                        |
| [@floating-ui/core](https://www.npmjs.com/package/@floating-ui/core)                             | MIT                | Copyright (c) 2021-present Floating UI contributors                                                                                                                                                                                                                                       |
| [@floating-ui/dom](https://www.npmjs.com/package/@floating-ui/dom)                               | MIT                | Copyright (c) 2021-present Floating UI contributors                                                                                                                                                                                                                                       |
| [@floating-ui/react-dom](https://www.npmjs.com/package/@floating-ui/react-dom)                   | MIT                | Copyright (c) 2021-present Floating UI contributors                                                                                                                                                                                                                                       |
| [@floating-ui/utils](https://www.npmjs.com/package/@floating-ui/utils)                           | MIT                | Copyright (c) 2021-present Floating UI contributors                                                                                                                                                                                                                                       |
| [@posthog/browser-common](https://www.npmjs.com/package/@posthog/browser-common)                 | Apache-2.0         | Copyright 2020 Posthog / Hiberly, Inc.<br>Copyright 2015 Mixpanel, Inc.                                                                                                                                                                                                                   |
| [@posthog/core](https://www.npmjs.com/package/@posthog/core)                                     | MIT and Apache-2.0 | Copyright (c) 2022 PostHog (part of Hiberly Inc)<br>Copyright 2021-2023 LiosK                                                                                                                                                                                                             |
| [@tanstack/history](https://www.npmjs.com/package/@tanstack/history)                             | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/react-router](https://www.npmjs.com/package/@tanstack/react-router)                   | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/react-start](https://www.npmjs.com/package/@tanstack/react-start)                     | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/react-start-client](https://www.npmjs.com/package/@tanstack/react-start-client)       | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/react-start-server](https://www.npmjs.com/package/@tanstack/react-start-server)       | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/react-store](https://www.npmjs.com/package/@tanstack/react-store)                     | MIT                | Copyright (c) 2021 Tanner Linsley                                                                                                                                                                                                                                                         |
| [@tanstack/router-core](https://www.npmjs.com/package/@tanstack/router-core)                     | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/start-client-core](https://www.npmjs.com/package/@tanstack/start-client-core)         | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/start-server-core](https://www.npmjs.com/package/@tanstack/start-server-core)         | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/start-storage-context](https://www.npmjs.com/package/@tanstack/start-storage-context) | MIT                | Copyright (c) 2021-present Tanner Linsley                                                                                                                                                                                                                                                 |
| [@tanstack/store](https://www.npmjs.com/package/@tanstack/store)                                 | MIT                | Copyright (c) 2021 Tanner Linsley                                                                                                                                                                                                                                                         |
| [class-variance-authority](https://www.npmjs.com/package/class-variance-authority)               | Apache-2.0         | Copyright 2022 Joe Bell                                                                                                                                                                                                                                                                   |
| [clsx](https://www.npmjs.com/package/clsx)                                                       | MIT                | Copyright (c) Luke Edwards (lukeed.com)                                                                                                                                                                                                                                                   |
| [cookie-es](https://www.npmjs.com/package/cookie-es)                                             | MIT                | Copyright (c) Pooya Parsa<br>Copyright (c) 2012-2014 Roman Shtylman<br>Copyright (c) 2015 Douglas Christopher Wilson<br>Copyright (c) 2015 Nathan Friedly (http://nfriedly.com/)                                                                                                          |
| [h3](https://www.npmjs.com/package/h3)                                                           | MIT                | Copyright (c) Pooya Parsa                                                                                                                                                                                                                                                                 |
| [isbot](https://www.npmjs.com/package/isbot)                                                     | Unlicense          | Public domain                                                                                                                                                                                                                                                                             |
| [lucide-react](https://www.npmjs.com/package/lucide-react)                                       | ISC                | Copyright (c) 2026 Lucide Icons and Contributors<br>Copyright (c) 2013-present Cole Bemis                                                                                                                                                                                                 |
| [maplibre-gl](https://www.npmjs.com/package/maplibre-gl)                                         | BSD-3-Clause       | Copyright (c) 2023, MapLibre contributors<br>Copyright (c) 2020, Mapbox<br>Copyright (C) 2011 by Evan Wallace<br>Copyright 2010-2016 Mike Bostock                                                                                                                                         |
| [nitro](https://www.npmjs.com/package/nitro)                                                     | MIT                | Copyright (c) Pooya Parsa and Nitro contributors                                                                                                                                                                                                                                          |
| [posthog-js](https://www.npmjs.com/package/posthog-js)                                           | Apache-2.0 and MIT | Copyright 2020 Posthog / Hiberly, Inc.<br>Copyright 2015 Mixpanel, Inc.<br>Copyright (c) 2013 Onur Can Cakmak and all TraceKit contributors<br>Copyright (c) 2012 Functional Software, Inc. dba Sentry<br>Copyright (c) 2017 Sentry<br>Copyright (c) Meta Platforms, Inc. and affiliates. |
| [posthog-node](https://www.npmjs.com/package/posthog-node)                                       | Apache-2.0         | Copyright 2020 Posthog / Hiberly, Inc.<br>Copyright 2015 Mixpanel, Inc.                                                                                                                                                                                                                   |
| [react](https://www.npmjs.com/package/react)                                                     | MIT                | Copyright (c) Meta Platforms, Inc. and affiliates.                                                                                                                                                                                                                                        |
| [react-dom](https://www.npmjs.com/package/react-dom)                                             | MIT                | Copyright (c) Meta Platforms, Inc. and affiliates.                                                                                                                                                                                                                                        |
| [rou3](https://www.npmjs.com/package/rou3)                                                       | MIT                | Copyright (c) Pooya Parsa                                                                                                                                                                                                                                                                 |
| [scheduler](https://www.npmjs.com/package/scheduler)                                             | MIT                | Copyright (c) Meta Platforms, Inc. and affiliates.                                                                                                                                                                                                                                        |
| [seroval](https://www.npmjs.com/package/seroval)                                                 | MIT                | Copyright (c) 2025 Alexis Munsayac                                                                                                                                                                                                                                                        |
| [seroval-plugins](https://www.npmjs.com/package/seroval-plugins)                                 | MIT                | Copyright (c) 2025 Alexis Munsayac                                                                                                                                                                                                                                                        |
| [shadcn](https://www.npmjs.com/package/shadcn)                                                   | MIT                | Copyright (c) 2023 shadcn                                                                                                                                                                                                                                                                 |
| [srvx](https://www.npmjs.com/package/srvx)                                                       | MIT                | Copyright (c) Pooya Parsa                                                                                                                                                                                                                                                                 |
| [tailwind-merge](https://www.npmjs.com/package/tailwind-merge)                                   | MIT                | Copyright (c) 2021 Dany Castillo                                                                                                                                                                                                                                                          |
| [tailwindcss](https://www.npmjs.com/package/tailwindcss)                                         | MIT                | Copyright (c) Tailwind Labs, Inc.                                                                                                                                                                                                                                                         |
| [tw-animate-css](https://www.npmjs.com/package/tw-animate-css)                                   | MIT                | Copyright (c) 2025 Wombosvideo                                                                                                                                                                                                                                                            |
| [use-sync-external-store](https://www.npmjs.com/package/use-sync-external-store)                 | MIT                | Copyright (c) Meta Platforms, Inc. and affiliates.                                                                                                                                                                                                                                        |
| [zod](https://www.npmjs.com/package/zod)                                                         | MIT                | Copyright (c) 2025 Colin McDonnell                                                                                                                                                                                                                                                        |
| [zustand](https://www.npmjs.com/package/zustand)                                                 | MIT                | Copyright (c) 2019 Paul Henschel                                                                                                                                                                                                                                                          |

MapLibre GL JS is built from these, and carries most of them inside its own file:

| Library                                                                                              | License           | Copyright                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [@mapbox/jsonlint-lines-primitives](https://www.npmjs.com/package/@mapbox/jsonlint-lines-primitives) | MIT               | Copyright (c) 2012 Zachary Carter                                                                                                                 |
| [@mapbox/point-geometry](https://www.npmjs.com/package/@mapbox/point-geometry)                       | ISC               | Copyright (c) 2024, Mapbox                                                                                                                        |
| [@mapbox/tiny-sdf](https://www.npmjs.com/package/@mapbox/tiny-sdf)                                   | BSD-2-Clause      | Copyright (c) 2016-2024 Mapbox, Inc.                                                                                                              |
| [@mapbox/unitbezier](https://www.npmjs.com/package/@mapbox/unitbezier)                               | BSD-2-Clause      | Copyright (C) 2008 Apple Inc. All Rights Reserved.                                                                                                |
| [@mapbox/vector-tile](https://www.npmjs.com/package/@mapbox/vector-tile)                             | BSD-3-Clause      | Copyright (c) 2024, Mapbox                                                                                                                        |
| [@mapbox/whoots-js](https://www.npmjs.com/package/@mapbox/whoots-js)                                 | ISC               | Copyright (c) 2017, Mapbox                                                                                                                        |
| [@maplibre/geojson-vt](https://www.npmjs.com/package/@maplibre/geojson-vt)                           | ISC               | Copyright (c) 2025 MapLibre contributors<br>Copyright (c) 2024, Mapbox                                                                            |
| [@maplibre/maplibre-gl-style-spec](https://www.npmjs.com/package/@maplibre/maplibre-gl-style-spec)   | ISC               | Copyright (c) 2020, MapLibre contributors<br>Copyright (c) 2020, Mapbox<br>Copyright (C) 2011 by Evan Wallace<br>Copyright 2010-2016 Mike Bostock |
| [@maplibre/mlt](https://www.npmjs.com/package/@maplibre/mlt)                                         | MIT OR Apache-2.0 | Copyright (c) 2024 MapLibre contributors<br>Copyright 2024 MapLibre contributors                                                                  |
| [@maplibre/vt-pbf](https://www.npmjs.com/package/@maplibre/vt-pbf)                                   | MIT               | Copyright (c) 2025 MapLibre contributors<br>Copyright (c) 2015 Anand Thakker<br>Copyright (c) 2014, Mapbox                                        |
| [earcut](https://www.npmjs.com/package/earcut)                                                       | ISC               | Copyright (c) 2026, Mapbox                                                                                                                        |
| [gl-matrix](https://www.npmjs.com/package/gl-matrix)                                                 | MIT               | Copyright (c) 2015-2025, Brandon Jones, Colin MacKenzie IV.                                                                                       |
| [json-stringify-pretty-compact](https://www.npmjs.com/package/json-stringify-pretty-compact)         | MIT               | Copyright (c) 2014, 2016, 2017, 2019, 2021, 2022 Simon Lydell                                                                                     |
| [kdbush](https://www.npmjs.com/package/kdbush)                                                       | ISC               | Copyright (c) 2026, Vladimir Agafonkin                                                                                                            |
| [minimist](https://www.npmjs.com/package/minimist)                                                   | MIT               | James Halliday                                                                                                                                    |
| [murmurhash-js](https://www.npmjs.com/package/murmurhash-js)                                         | MIT               | Gary Court, Austin Appleby                                                                                                                        |
| [pbf](https://www.npmjs.com/package/pbf)                                                             | BSD-3-Clause      | Copyright (c) 2024, Mapbox                                                                                                                        |
| [potpack](https://www.npmjs.com/package/potpack)                                                     | ISC               | Copyright (c) 2025, Mapbox                                                                                                                        |
| [protocol-buffers-schema](https://www.npmjs.com/package/protocol-buffers-schema)                     | MIT               | Copyright (c) 2014 Mathias Buus                                                                                                                   |
| [quickselect](https://www.npmjs.com/package/quickselect)                                             | ISC               | Copyright (c) 2024, Vladimir Agafonkin                                                                                                            |
| [resolve-protobuf-schema](https://www.npmjs.com/package/resolve-protobuf-schema)                     | MIT               | Copyright (c) 2014 Mathias Buus                                                                                                                   |
| [tinyqueue](https://www.npmjs.com/package/tinyqueue)                                                 | ISC               | Copyright (c) 2017, Vladimir Agafonkin                                                                                                            |

## Videos, names and marks

The videos are played by YouTube's own embedded player and belong to whoever published them. Their titles and channel names are shown to give credit. No video is stored here. Three pictures of the README, `round.webp`, `map.webp` and `phone-round.webp` in `docs/assets`, show a frame of [“Salvador como você nunca viu”](https://www.youtube.com/watch?v=Z_6vS1AXyKk), by Above The Grid, and the MIT license does not cover it.

YouTube, Google, OpenStreetMap and every other name or mark belong to their owners. Mapagaio is not affiliated with any of them, nor endorsed by them.

## License texts

### MIT

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### ISC

```text
Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

### BSD-2-Clause

```text
Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS “AS IS” AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause

```text
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of pbf nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause, for the map style

```text
Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
* Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
* Neither the name of Mapbox nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### MapLibre GL JS

```text
Copyright (c) 2023, MapLibre contributors

All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

    * Redistributions of source code must retain the above copyright notice,
      this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above copyright notice,
      this list of conditions and the following disclaimer in the documentation
      and/or other materials provided with the distribution.
    * Neither the name of MapLibre GL JS nor the names of its contributors
      may be used to endorse or promote products derived from this software
      without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.


-------------------------------------------------------------------------------

Contains code from mapbox-gl-js v1.13 and earlier

Version v1.13 of mapbox-gl-js and earlier are licensed under a BSD-3-Clause license

Copyright (c) 2020, Mapbox
Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice,
  this list of conditions and the following disclaimer.
* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.
* Neither the name of Mapbox GL JS nor the names of its contributors
  may be used to endorse or promote products derived from this software
  without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE,
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.


-------------------------------------------------------------------------------

Contains code from glfx.js

Copyright (C) 2011 by Evan Wallace

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

--------------------------------------------------------------------------------

Contains a portion of d3-color https://github.com/d3/d3-color

Copyright 2010-2016 Mike Bostock
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Lucide

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Apache-2.0

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS
```

### Unlicense

```text
This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <http://unlicense.org/>
```
