
$(()=>
{
  console.log('on page load')

  $('#Loginbttn').on('click', login)

});

function login()
{
    console.log('log in button has been preesed');
}