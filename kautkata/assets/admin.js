// Reloads the Kautkata page while a scan is queued or running, so the summary appears without a click.
( function () {
	var page = document.querySelector( '[data-kautkata-refresh]' );
	if ( ! page ) {
		return;
	}
	var seconds = parseInt( page.getAttribute( 'data-kautkata-refresh' ), 10 ) || 20;
	setTimeout( function () {
		if ( ! document.hidden ) {
			window.location.reload();
		} else {
			document.addEventListener( 'visibilitychange', function () {
				window.location.reload();
			}, { once: true } );
		}
	}, seconds * 1000 );
} )();
