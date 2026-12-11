CAR PHOTOS
==========
Put car photos in this folder, then list each one in data/cars.csv:

  Keyword,Photo,Description
  miata,miata.jpg,"130bhp, 152Nm, 1040kg, 197+ km/h - Optimal temp"
  civic,civic.jpg,

Any car whose name contains the keyword uses that photo
(e.g. "Mazda Miata NA '90" -> miata.jpg). Keywords aren't case-sensitive.
If two keywords match, the longer one wins (e.g. "civic eg6" beats "civic").
.jpg or .png both work. A car with no matching photo shows a checkered placeholder.

GitHub file names ARE case-sensitive: "Miata.JPG" is not the same as "miata.jpg".
