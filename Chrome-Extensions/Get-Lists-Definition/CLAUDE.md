Create a google chrome extension that will allow me to copy the list definition of a SharePoint list.
No need for auth, it will simply be working when i am navigated to the /_layouts/15/listedit.aspx?List={listid} of a given SharePoint list

There is always a table in HTML representing the column name and type like:
<table width="100%" border="0" cellspacing="0" cellpadding="0" summary="Onboarding" style="padding-bottom:12px"> <tbody><tr> <th scope="col" class="ms-vh2-nofilter" width="25%" id="1600"> Column (click to edit) </th> <th scope="col" class="ms-vh2-nofilter" width="25%" id="1700">Type</th> <th scope="col" class="ms-vh2-nofilter" colspan="2" id="1800"> Required </th> </tr> <tr class=""><td class="ms-vb2"> <a id="LinkEditField1" href="FldEdit.aspx?List=%7B82F3B11E%2D6DD1%2D482C%2DBC09%2D0C58412B1098%7D&amp;Field=Title"> Title</a> </td> <td class="ms-vb2">Single line of text</td> <td colspan="2" class="ms-vb2"> </td> </tr> <tr class="ms-alternating"> <td class="ms-vb2"> <a id="LinkEditField11" href="FldEditEx.aspx?List=%7B82F3B11E%2D6DD1%2D482C%2DBC09%2D0C58412B1098%7D&amp;Field=Modified"> Modified</a> </td> <td class="ms-vb2">Date and Time </td> <td colspan="2" class="ms-vb2"> </td> </tr> <tr class=""> <td class="ms-vb2"> <a id="LinkEditField12" href="FldEditEx.aspx?List=%7B82F3B11E%2D6DD1%2D482C%2DBC09%2D0C58412B1098%7D&amp;Field=Created"> Created</a> </td> <td class="ms-vb2">Date and Time </td> <td colspan="2" class="ms-vb2"> </td> </tr> <tr class="ms-alternating"> <td class="ms-vb2"> <a id="LinkEditField83" href="FldEditEx.aspx?List=%7B82F3B11E%2D6DD1%2D482C%2DBC09%2D0C58412B1098%7D&amp;Field=Author"> Created By</a> </td> <td class="ms-vb2">Person or Group </td> <td colspan="2" class="ms-vb2"> </td> </tr> <tr class=""> <td class="ms-vb2"> <a id="LinkEditField84" href="FldEditEx.aspx?List=%7B82F3B11E%2D6DD1%2D482C%2DBC09%2D0C58412B1098%7D&amp;Field=Editor"> Modified By</a> </td> <td class="ms-vb2">Person or Group </td> <td colspan="2" class="ms-vb2"> </td> </tr> </tbody></table>

In the href, you will find the Internal name of the column.

What I want is when using the chrome extension, to get the clipboard copy of the following table:

Name | Internal Name | Type | Required

