const userId = [{
    "id": 1,
    "name": "ark",
},
{
    "id": 3,
    "name": "vrk"
},
{
    "id": 2,
    "name": "crk"
}
]

const BlogPost = [
    {
        "id": 1,
        "blog": 2,
    },
    {
        "id": 2,
        "blog": 1
    },
    {
        "id": 3,
        "blog": 2
    }
]

function ImplementLoop(){
    let res = [];

for (let i = 0; i < userId.length; i++) {
    for (let j = 0; j < BlogPost.length; j++) {
        if (userId[i].id == BlogPost[j].blog) {
            //     const gencrostable = {
            //         "name":userId[i]["name"],
            //         "blog":BlogPost[j]["blog"]
            res.push({ ...userId[i], ...BlogPost[j] })
        }

    }

    return res;
}

}


function ImplmentSort(){
    let res = [];

    BlogPost.sort((a,b)=>a.blog - b.blog); // sorting one table 

    userId.sort((a,b)=>a.id - b.id)  // sorting second table

    let i = 0, j = 0;
    while (i < userId.length && j < BlogPost.length) {
        if (userId[i].id < BlogPost[j].blog) {
            i++;
        } else if (userId[i].id > BlogPost[j].blog) {
            j++;
        } else {
            res.push({ ...userId[i], ...BlogPost[j] });
            j++;
        }
    }
    return res;

}

ImplmentSort()

