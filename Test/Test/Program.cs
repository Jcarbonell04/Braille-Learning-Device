//Console.WriteLine("Hello, World!");
Random rand = new Random();
List<int> inlist = new List<int>();

for (int i = inlist.Count; i < 26; i++)
   inlist.Add(rand.Next(-10, 10));


foreach (int num in inlist)
 Console.Write($"{num},");
