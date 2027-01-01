# Acceptance: reference part «Дно»

Status: partial A-A benchmark only; complete drawing and manufacturing acceptance pending.

## Reference transcription and assumptions
From the supplied drawing image: section A-A shows 997.60 mm and 20 mm end flanges; the flat-pattern envelope is 1031.35 × 454.30 mm. The main opening is 500 × 160 mm. Visible hole diameters: 5, 7.5, 9 mm. Original t=1.5 mm, R=1.5 mm, K=0.22; modified t=1.2 mm, R=1.2 mm, K=0.35; rotations 90 degrees. The modified case must preserve nominal formed dimensions.

Interpret A-A 997.60 and both 20 mm flange lengths as outside-sharp dimensions for this partial benchmark. This assumption is consistent with the independent reference flat X dimension; it does not determine the remaining geometry. The original image does not specify every coordinate, corner radius, trim, or dimension reference unambiguously. Do not scale the raster to invent them. Obtain the complete dimensioned drawing or source CAD, or individually confirm the missing values.

## Stage 1 — manual partial check on iPhone
Open production PWA, section «Згини по периметру». Create a new test project named «Дно — A-A контроль». Enter t=1.5; base X=997.60 with outside-sharp reference at both ends; base Y=60 with tangent references (synthetic solely for this check). Add one left and one right bend: R=1.5, K=0.22, 90°, down; following segment length 20, current bend outside-sharp, free end tangent. All trims 0; no other bends or cutouts. Expected flat X=1031.349114556... mm (1031.35 to two decimals), formed X=997.60 mm. Save the project, export SVG and DXF, reopen and verify identical geometry. Save as a new project, change t and both R to 1.2 and both K to 0.35. Expected flat X=1033.089380099... mm; formed X unchanged; increase 1.740265543... mm. Synthetic Y is not a test of the real part's Y.

Independent calculation: BA=pi/2*(R+K*t), BD=2*(R+t)-BA, flat X=997.60+20+20-2*BD.

## Stage 2 — complete actual part
Confirm all base and segment dimensions and references, signed outward chains for each edge, both trims for every bend and straight band, opening corner radius, hole counts and exact coordinates. Enter the real original geometry and compare the complete outline, flat envelope, individual dimensions, bend directions/axes and opening/holes with the reference drawing. Reproduce modified variant separately and verify formed dimensions, including feature locations. Flat cutout coordinates currently require review/re-entry when process parameters change; automatic formed-coordinate preservation is not implemented.

## Stage 3 — independent CAD/CAM and device acceptance
Open exported DXF in AutoCAD/CAM. Verify units mm and 1:1 dimensions; outer and inner contour closure, native ARC and CIRCLE, absence of all bend axes, text, dimensions and construction entities. No kerf offset. Verify SVG exports, project save/reopen and modified-copy isolation in iPhone Safari/PWA. Verify real forming feasibility separately (tooling, corner interference, minimum webs, springback). Record actual measured deviations and explicit agreed tolerances before any manufacturing approval. Wireframe views include hidden lines and seams; they are not a full production drawing.

Pass requires recorded actual results. Neither a merged PR nor a synthetic fixture constitutes complete real-part or production acceptance.
